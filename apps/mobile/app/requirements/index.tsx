import { useState, useEffect, useMemo, useCallback } from 'react'
import { View, Text } from 'react-native'
import { router } from 'expo-router'
import { inArray } from 'drizzle-orm'
import { useDb } from '../../hooks/useDb'
import { useFocusListings } from '../../hooks/useFocusListings'
import { isSchoolFocusSlug } from '../../utils/focusSlug'
import { listings as listingsTable } from '../../db/schema'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing, iosTextStyle, weight } from '../../theme/tokens'
import { Screen } from '../../components/ui/Screen'
import { PageTitle } from '../../components/ui/PageTitle'
import { useBreakpoint } from '../../hooks/useBreakpoint'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { Skeleton } from '../../components/ui/Skeleton'
import { ErrorState } from '../../components/ui/ErrorState'
import { EmptyState } from '../../components/ui/EmptyState'
import { AppIcon } from '../../components/icons/AppIcon'
import { DetailTopBar } from '../../components/explore/DetailTopBar'
import { RequirementsChecklist } from '../../components/RequirementsChecklist'

// ---------------------------------------------------------------------------
// One focus listing's requirements, parsed from the listings.requirements JSON.
// ---------------------------------------------------------------------------
interface ListingRequirements {
  slug: string
  title: string
  type: string
  requirements: string[]
}

function parseRequirements(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

// ---------------------------------------------------------------------------
// One focus listing's checklist. Reuses RequirementsChecklist — the SAME
// component the listing page renders — so ticks persist to user_requirements
// and both screens stay in sync.
// ---------------------------------------------------------------------------
function ListingSection({ item, collapsible }: { item: ListingRequirements; collapsible: boolean }) {
  const { theme: t } = useTheme()
  const [acquired, setAcquired] = useState(0)
  const total = item.requirements.length
  const allDone = total > 0 && acquired >= total
  const onAcquiredCountChange = useCallback((a: number) => setAcquired(a), [])

  return (
    <Card style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm }}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={iosTextStyle('headline', t.textPrimary)} numberOfLines={2} maxFontSizeMultiplier={1.6}>{item.title}</Text>
          <Badge label={item.type === 'scholarship' ? 'Scholarship' : 'Entrance exam'} tone="neutral" />
        </View>
        {total > 0 ? (
          <Text
            style={{ ...iosTextStyle('footnote', allDone ? t.success : t.textSecondary), ...weight('600') }}
            maxFontSizeMultiplier={1.6}
            accessibilityLabel={`${acquired} of ${total} requirements done`}
          >
            {acquired}/{total} done
          </Text>
        ) : null}
      </View>
      {total > 0 ? (
        <>
          <ProgressBar value={acquired / total} label={`${item.title} requirements done`} tone={allDone ? 'success' : 'accent'} />
          <RequirementsChecklist
            listingSlug={item.slug}
            requirements={item.requirements}
            onAcquiredCountChange={onAcquiredCountChange}
            collapsible={collapsible}
          />
        </>
      ) : (
        <Text style={iosTextStyle('footnote', t.textSecondary)} maxFontSizeMultiplier={1.6}>
          No requirements listed yet. Check the official site.
        </Text>
      )}
    </Card>
  )
}

export default function RequirementsScreen() {
  const db = useDb()
  const { theme: t } = useTheme()
  const bp = useBreakpoint()
  const { focusListings: focusListingsList } = useFocusListings()

  const [reqsBySlug, setReqsBySlug] = useState<Map<string, { requirements: string[] }>>(() => new Map())
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  // Stable list of focus slugs — drives the listings.requirements fetch.
  const focusSlugs = useMemo(() => focusListingsList.map(f => f.slug), [focusListingsList])
  const slugsKey = useMemo(() => focusSlugs.join(','), [focusSlugs])

  // Load the requirements JSON for every focus listing in one query.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      if (focusSlugs.length === 0) {
        if (!cancelled) { setReqsBySlug(new Map()); setLoading(false) }
        return
      }
      setFailed(false)
      try {
        const rows = await db
          .select({ slug: listingsTable.slug, requirements: listingsTable.requirements })
          .from(listingsTable)
          .where(inArray(listingsTable.slug, focusSlugs))
        if (!cancelled) {
          setReqsBySlug(new Map(rows.map(r => [r.slug, { requirements: parseRequirements(r.requirements) }])))
        }
      } catch (e) {
        console.warn('[requirements] load failed:', e)
        if (!cancelled) setFailed(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
    // slugsKey captures the set of focus slugs; db is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, slugsKey, attempt])

  // Focus listings (title/type/order) joined with their parsed requirements.
  // School-level focus entries have no requirements checklist — excluded.
  const sections = useMemo<ListingRequirements[]>(
    () => focusListingsList.filter(f => !isSchoolFocusSlug(f.slug)).map(f => ({
      slug: f.slug,
      title: f.title,
      type: f.type,
      requirements: reqsBySlug.get(f.slug)?.requirements ?? [],
    })),
    [focusListingsList, reqsBySlug],
  )

  const twoUp = bp === 'expanded' && sections.length > 1

  return (
    <Screen header={<DetailTopBar bare fallbackHref="/" />} width={twoUp ? 'wide' : 'reading'}>
      <PageTitle
        title="Requirements"
        lead={sections.length > 0 ? 'Documents for the exams and scholarships in your Focus. Tick each one as you get it.' : undefined}
      />
      {loading ? (
        <View testID="requirements-skeleton" accessible accessibilityLabel="Loading requirements" aria-busy style={{ gap: spacing.lg }}>
          <Skeleton height={160} radius={radius.card} />
          <Skeleton height={160} radius={radius.card} />
        </View>
      ) : failed ? (
        <ErrorState onRetry={() => { setLoading(true); setAttempt(n => n + 1) }} />
      ) : sections.length > 0 ? (
        <View
          testID="requirements-grid"
          style={{ flexDirection: twoUp ? 'row' : 'column', flexWrap: twoUp ? 'wrap' : 'nowrap', gap: spacing.lg, alignItems: twoUp ? 'flex-start' : 'stretch' }}
        >
          {sections.map(item => (
            <View key={item.slug} style={twoUp ? { flexBasis: '47%', flexGrow: 1, minWidth: 0 } : undefined}>
              <ListingSection item={item} collapsible={sections.length > 1} />
            </View>
          ))}
        </View>
      ) : (
        <EmptyState
          icon={<AppIcon name="requirements" size={26} color={t.textSecondary} />}
          title="Nothing to track yet"
          body="Add an exam or scholarship to Focus from Explore, and its requirements show up here."
          actionLabel="Browse Explore"
          onAction={() => router.push('/explore')}
        />
      )}
    </Screen>
  )
}
