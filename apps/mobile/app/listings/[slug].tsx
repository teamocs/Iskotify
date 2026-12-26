import { useState, useEffect, useCallback } from 'react'
import { View, Linking } from 'react-native'
import { useLocalSearchParams, router } from 'expo-router'
import { eq } from 'drizzle-orm'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import {
  Bookmark1Outlined, ArrowAngularTopRightOutlined, HourglassOutlined, FileQuestionOutlined, CheckCircle1Outlined,
} from '@lineiconshq/free-icons'
import { useDb } from '../../hooks/useDb'
import { useFirstDownload } from '../../hooks/useFirstDownload'
import { useFocusListings } from '../../hooks/useFocusListings'
import { useBreakpoint, columnCount } from '../../hooks/useBreakpoint'
import { listings as listingsTable, resultWatches } from '../../db/schema'
import { useTheme } from '../../theme/ThemeContext'
import { RequirementsChecklist } from '../../components/RequirementsChecklist'
import { SuggestDateCorrectionModal } from '../../components/SuggestDateCorrectionModal'
import { AppIcon } from '../../components/icons/AppIcon'
import { Screen } from '../../components/ui/Screen'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { InsetGroup, InsetRow } from '../../components/ui/InsetGroup'
import { PressableScale } from '../../components/ui/Pressable'
import { SectionHeader } from '../../components/ui/SectionHeader'
import { Skeleton } from '../../components/ui/Skeleton'
import { EmptyState } from '../../components/ui/EmptyState'
import { StillDownloading } from '../../components/StillDownloading'
import { ErrorState } from '../../components/ui/ErrorState'
import { Text } from '../../components/ui/Text'
import { decorative, focusRing } from '../../components/ui/a11y'
import { LargeTitleHeader } from '../../components/navigation/LargeTitleHeader'
import { DetailTopBar } from '../../components/explore/DetailTopBar'
import { DateHero } from '../../components/explore/DateHero'
import { Disclosure } from '../../components/explore/Disclosure'
import { externalLinkProps } from '../../components/explore/externalLink'
import { dateSteps, daysUntilDate, matchBadge, sourceHost } from '../../components/explore/exploreModel'
import { radius, spacing, weight } from '../../theme/tokens'
import { getSettings } from '../../services/settings'
import { listRunnableBlueprints } from '../../services/examBlueprints'
import { hasReviewContent } from '../../services/practiceSignals'
import { SAVE_FAILED, useSaveToFocus } from '../../hooks/useSaveToFocus'
import { scheduleWebPersist } from '../../db/webPersist'
import { Snackbar } from '../../components/ui/Snackbar'
import { titleParts } from '../../utils/listingTitle'
import { matchScholarship, scholarshipProfileIncomplete, studentProfileFromSettings } from '../../utils/scholarshipMatch'
import type { MatchResult, StudentProfile } from '../../utils/scholarshipMatch'

interface FullListing {
  id: string
  slug: string
  title: string
  type: string
  status: string
  examDate: number | null
  deadline: number | null
  region: string
  description: string
  requirements: string
  coverage: string
  provider: string
  externalUrl: string
  grantAmount: string
  resultsDate: number | null
  // scholarship-specific
  province: string | null
  city: string | null
  scope: string
  isVerified: boolean
  incomeCeiling: number | null
  gwaRequirement: number | null
  monthlyStipend: number | null
  serviceObligationYears: number | null
  hasEntranceExam: boolean
  applicationWindow: string | null
  scholarshipMeta: string
}

type Status = 'loading' | 'ready' | 'missing' | 'error'

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  try { return (JSON.parse(raw ?? '') as T) ?? fallback } catch { return fallback }
}

function peso(n: number): string {
  return `₱${n.toLocaleString('en-PH')}`
}

function preview(text: string, max = 60): string {
  const flat = text.replace(/\n/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max).trimEnd()}…` : flat
}

// ── Small local pieces ────────────────────────────────────────────────────────

/** Label/value line inside the detail disclosures. */
function FactRow({ label, value }: { label: string; value: string }) {
  const { theme: t } = useTheme()
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm, paddingVertical: spacing.xs }}>
      <Text role="footnote" color={t.textSecondary}>{label}</Text>
      <Text role="footnote" style={[weight('600'), { textAlign: 'right', flexShrink: 1 }]}>{value}</Text>
    </View>
  )
}

/** A reason line with a drawn dot, not a "•" glyph. */
function Bullet({ children, color }: { children: string; color: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
      <View {...decorative} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color, marginTop: 8 }} />
      <Text role="footnote" color={color} style={{ flex: 1 }}>{children}</Text>
    </View>
  )
}

/**
 * The page's one maroon action when it leaves the app (apply on the official
 * site). Mirrors Button's primary variant, but as a link: a real <a href> on
 * web (the shared Button always announces as a button).
 */
function PrimaryLinkButton({ label, url }: { label: string; url: string }) {
  const { theme: t } = useTheme()
  return (
    <PressableScale
      testID="primary-action"
      {...externalLinkProps(url)}
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityHint="Opens in your browser"
      style={({ pressed, focused }) => [
        {
          minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
          paddingHorizontal: spacing.xxl, borderRadius: radius.button, borderCurve: 'continuous',
          backgroundColor: pressed ? t.accentPressed : t.accent,
        },
        focusRing(t.focusRing, focused),
      ]}
    >
      <Text role="headline" color={t.textInverse}>{label}</Text>
      <View {...decorative}>
        <Lineicons icon={ArrowAngularTopRightOutlined} size={16} color={t.textInverse} />
      </View>
    </PressableScale>
  )
}

function DetailSkeleton() {
  return (
    <View testID="listing-skeleton" accessible accessibilityLabel="Loading" aria-busy style={{ gap: spacing.lg, paddingTop: spacing.md }}>
      <Skeleton width={96} height={20} radius={radius.capsule} />
      <Skeleton width="80%" height={28} />
      <Skeleton width="50%" height={14} />
      <Skeleton height={160} radius={radius.group} />
      <Skeleton height={48} radius={radius.button} />
    </View>
  )
}

// ── Screen ────────────────────────────────────────────────────────────────────

export default function ListingDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const db = useDb()
  const { theme: t } = useTheme()
  const twoUp = columnCount(useBreakpoint()) === 2
  const [listing, setListing] = useState<FullListing | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [attempt, setAttempt] = useState(0)
  const [acquiredCount, setAcquiredCount] = useState(0)
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null)
  const [reasonsOpen, setReasonsOpen] = useState(false)
  const [profileIncomplete, setProfileIncomplete] = useState(false)
  const [watchingResults, setWatchingResults] = useState(false)
  // What this exam can be practised with: a runnable mock, topic review only, or
  // nothing yet (null while unknown, so no button flashes in and out).
  const [practice, setPractice] = useState<'mock' | 'review' | 'none' | null>(null)
  const [showDateCorrection, setShowDateCorrection] = useState(false)
  // The save message sits above the footer, whatever its height at this text size.
  const [footerHeight, setFooterHeight] = useState(0)
  const focus = useFocusListings()
  const inFocus = focus.isInFocus(slug)
  const focusPriority = focus.getPriority(slug)
  const { toggle: toggleSave, say, message: saveMessage, dismiss: dismissSaveMessage } = useSaveToFocus(focus)

  useEffect(() => {
    let alive = true
    setStatus('loading')
    void (async () => {
      try {
        const [listingRows, watchRows, settings] = await Promise.all([
          db.select().from(listingsTable).where(eq(listingsTable.slug, slug)).limit(1),
          db.select({ slug: resultWatches.slug }).from(resultWatches).where(eq(resultWatches.slug, slug)).limit(1),
          getSettings(db),
        ])
        if (!alive) return
        const l = (listingRows[0] ?? null) as FullListing | null
        setListing(l)
        setWatchingResults(watchRows.length > 0)

        if (l && l.type === 'scholarship') {
          // Income and GWA only count while the student has consented to their use.
          const studentProfile: StudentProfile = studentProfileFromSettings(settings)
          setProfileIncomplete(scholarshipProfileIncomplete({
            gwa: studentProfile.gwa ?? null, province: studentProfile.province ?? null, incomeBracket: studentProfile.incomeBracket ?? null,
          }))
          const meta = parseJson<Record<string, unknown>>(l.scholarshipMeta, {})
          setMatchResult(matchScholarship({
            scope: (l.scope ?? 'national') as 'national' | 'regional' | 'provincial' | 'city' | 'school',
            isVerified: l.isVerified ?? false,
            incomeCeiling: l.incomeCeiling ?? null,
            gwaRequirement: l.gwaRequirement ?? null,
            serviceObligationYears: l.serviceObligationYears ?? null,
            province: l.province ?? null,
            city: l.city ?? null,
            targetYearLevels: Array.isArray(meta.target_year_levels) ? (meta.target_year_levels as unknown[]).map(String) : [],
            hucExcluded: !!meta.huc_excluded,
          }, studentProfile))
        }
        setStatus(l ? 'ready' : 'missing')

        // Non-blocking: can this exam's mock actually run (never "This mock isn't
        // ready yet")? Else does it have topics to review?
        if (l?.type === 'exam') {
          Promise.all([listRunnableBlueprints(db), hasReviewContent(db, slug)])
            .then(([runnable, review]) => {
              if (alive) setPractice(runnable.some(b => b.slug === slug) ? 'mock' : review ? 'review' : 'none')
            })
            .catch(() => { /* the practice CTA simply won't appear */ })
        }
      } catch (e) {
        console.warn('[listing] load failed:', e)
        if (alive) setStatus('error')
      }
    })()
    return () => { alive = false }
  }, [db, slug, attempt])

  const download = useFirstDownload(status === 'missing', () => setAttempt(a => a + 1))

  const toggleResultWatch = useCallback(async () => {
    if (!listing) return
    try {
      if (watchingResults) {
        await db.delete(resultWatches).where(eq(resultWatches.slug, listing.slug))
      } else {
        await db.insert(resultWatches).values({ slug: listing.slug, addedAt: Date.now() }).onConflictDoNothing()
      }
      scheduleWebPersist()
      setWatchingResults(on => !on)
    } catch (e) {
      console.warn('[listing] results watch failed:', e)
      say(SAVE_FAILED)
    }
  }, [db, listing, watchingResults, say])

  const isScholarship = listing?.type === 'scholarship'
  const fallbackHref = isScholarship ? '/explore?section=scholarships' : '/explore?section=universities'

  // ── Non-ready states ────────────────────────────────────────────────────────

  if (status !== 'ready' || !listing) {
    return (
      <Screen width={twoUp ? 'wide' : 'reading'} header={<DetailTopBar bare fallbackHref={fallbackHref} />}>
        {status === 'loading' || (status === 'missing' && download === 'checking') ? <DetailSkeleton /> : status === 'error' ? (
          <ErrorState title="Couldn't load this listing" onRetry={() => setAttempt(a => a + 1)} />
        ) : download === 'downloading' ? (
          <StillDownloading title="Getting this listing ready" actionLabel="Back to Explore" onAction={() => router.replace('/explore')} />
        ) : (
          <EmptyState
            icon={<Lineicons icon={FileQuestionOutlined} size={26} color={t.textSecondary} />}
            title="We couldn't find this listing"
            body="It may have been removed or renamed since your last sync."
            actionLabel="Back to Explore"
            onAction={() => router.replace('/explore')}
          />
        )}
      </Screen>
    )
  }

  // ── Derived ─────────────────────────────────────────────────────────────────

  const isExam = listing.type === 'exam'
  const name = titleParts(listing.title)
  const keyDate = isExam ? (listing.examDate ?? listing.deadline) : (listing.deadline ?? listing.examDate)
  const daysLeft = daysUntilDate(keyDate)
  const requirements = parseJson<unknown[]>(listing.requirements, []).map(String)
  const meta = isScholarship ? parseJson<Record<string, unknown>>(listing.scholarshipMeta, {}) : {}
  const otherBenefits: string[] = Array.isArray(meta.other_benefits) ? (meta.other_benefits as unknown[]).map(String) : []
  const hasBenefits = !!(listing.coverage || listing.grantAmount || otherBenefits.length > 0)
  const match = matchResult ? matchBadge(matchResult.status) : null
  const extraReasons = matchResult ? [...matchResult.reasons.slice(2)] : []
  const warnings = matchResult?.warnings ?? []
  const obligation = listing.serviceObligationYears ?? 0
  // The trust rule: every date shows its official source, when the catalog has one.
  const host = sourceHost(listing.externalUrl)

  const benefitsPreview = listing.grantAmount ? `₱${listing.grantAmount} grant`
    : listing.monthlyStipend != null ? `${peso(listing.monthlyStipend)} monthly stipend`
    : otherBenefits[0] ?? preview(listing.coverage)

  // ── Blocks ──────────────────────────────────────────────────────────────────

  const hero = (
    <View style={{ gap: spacing.xs }}>
      <LargeTitleHeader
        testID="listing-title"
        collapses={false}
        eyebrow={isExam ? 'Entrance exam' : 'Scholarship'}
        title={name.lead}
        subtitle={[name.rest, name.rest?.includes(listing.provider ?? '') ? null : listing.provider].filter(Boolean).join(' · ') || undefined}
      />
      {listing.status && listing.status !== 'active' && !(listing.status === 'upcoming' && daysLeft != null && daysLeft < 0) ? (
        <Badge label={listing.status.charAt(0).toUpperCase() + listing.status.slice(1)} tone="warning" />
      ) : null}
    </View>
  )

  // 1. The next date, 2. where it comes from and who it is for: what a student decides on.
  const keyFacts = (
    <View testID="listing-key-facts" style={{ gap: spacing.lg }}>
      <DateHero steps={dateSteps(listing)} isExam={isExam} />

      <InsetGroup inset={false} testID="listing-facts">
        {host ? (
          <InsetRow
            testID="listing-source"
            icon="globe"
            title={`Official site: ${host}`}
            accessibilityRole="link"
            accessibilityLabel={`Official site: ${host}, opens in your browser`}
            onPress={() => { Linking.openURL(listing.externalUrl).catch(() => { /* no handler for the link */ }) }}
          />
        ) : null}
        <InsetRow icon="school" title="Open to" subtitle={listing.region || 'Students nationwide'} />
      </InsetGroup>

      {isScholarship ? (
        <View style={{ gap: spacing.sm }}>
          <Text role="footnote" color={t.textSecondary} style={[weight('600'), { paddingHorizontal: spacing.lg }]}>Eligibility</Text>
          <View style={{ backgroundColor: t.surface, borderRadius: radius.group, borderCurve: 'continuous', padding: spacing.lg, gap: spacing.sm }}>
            {match && matchResult && !profileIncomplete ? (
              <View style={{ gap: spacing.sm }}>
                <Badge label={match.label} tone={match.tone} />
                {matchResult.reasons.slice(0, 2).map(r => <Bullet key={r} color={t.textSecondary}>{r}</Bullet>)}
                {reasonsOpen ? (
                  <>
                    {extraReasons.map(r => <Bullet key={r} color={t.textSecondary}>{r}</Bullet>)}
                    {warnings.map(w => <Bullet key={w} color={t.warningStrong}>{w}</Bullet>)}
                  </>
                ) : null}
                {extraReasons.length + warnings.length > 0 ? (
                  <Button
                    label={reasonsOpen ? 'Show fewer reasons' : `Show ${extraReasons.length + warnings.length} more`}
                    variant="ghost"
                    size="sm"
                    onPress={() => setReasonsOpen(v => !v)}
                    style={{ marginLeft: -spacing.lg }}
                  />
                ) : null}
              </View>
            ) : (
              <View style={{ gap: spacing.sm }}>
                <Text role="footnote">
                  Add your GWA, family income and province to see if you qualify.
                </Text>
                <Button label="Complete profile" variant="secondary" size="sm" onPress={() => router.push('/profile/scholarship-info')} />
              </View>
            )}
            {obligation > 0 ? (
              <View
                style={{
                  flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start',
                  padding: spacing.md, borderRadius: radius.field, backgroundColor: t.warningSurface,
                }}
              >
                <View {...decorative} style={{ marginTop: 2 }}>
                  <Lineicons icon={HourglassOutlined} size={16} color={t.warningStrong} />
                </View>
                <Text role="footnote" color={t.warningStrong} style={{ flex: 1 }}>
                  Requires {obligation} year{obligation === 1 ? '' : 's'} of service after graduation.
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  )

  // 3. The one primary action, held in the footer; saving (Focus) stays in the page.
  const primary = isExam ? (
    practice === 'mock' ? (
      <Button
        testID="primary-action"
        label="Take a mock exam"
        size="lg"
        fullWidth
        icon={<AppIcon name="mock" size={20} color={t.textInverse} />}
        onPress={() => router.push(`/practice/exam/${slug}`)}
      />
    ) : practice === 'review' ? (
      // The exam's chooser: topic review now, with "Mock exam coming soon".
      <Button testID="primary-action" label="Practise for this exam" size="lg" fullWidth onPress={() => router.push(`/practice/start/${slug}`)} />
    ) : null
  ) : listing.externalUrl ? (
    <PrimaryLinkButton label="Apply on the official site" url={listing.externalUrl} />
  ) : null

  const actions = (
    <View testID="listing-actions" style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button
          label={inFocus ? `In Focus #${focusPriority}` : 'Add to Focus'}
          accessibilityLabel={inFocus ? `In Focus #${focusPriority}. Remove from Focus` : 'Add to Focus'}
          accessibilityHint={inFocus ? undefined : 'Keeps it in your Focus list and shows its dates on Today'}
          variant="secondary"
          icon={<Lineicons icon={inFocus ? CheckCircle1Outlined : Bookmark1Outlined} size={16} color={t.accentText} />}
          onPress={() => toggleSave(slug)}
        />
        {isExam ? (
          <Button
            label={watchingResults ? 'Watching results' : 'Watch results'}
            accessibilityHint={watchingResults ? 'Stops tracking this exam in the Results Tracker' : 'Adds this exam to the Results Tracker'}
            variant="ghost"
            icon={<AppIcon name="bell" size={18} color={t.accentText} />}
            onPress={() => { void toggleResultWatch() }}
          />
        ) : null}
      </View>
      {isExam && practice === 'none' ? <Text role="footnote" color={t.textSecondary}>Practice coming soon</Text> : null}
    </View>
  )

  const requirementsBlock = requirements.length > 0 ? (
    <View>
      <SectionHeader title={`Requirements (${acquiredCount}/${requirements.length})`} subtitle="Tick each document as you get it" />
      <RequirementsChecklist listingSlug={slug} requirements={requirements} onAcquiredCountChange={setAcquiredCount} collapsible />
    </View>
  ) : null

  const details = (
    <View>
      {listing.description ? (
        <Disclosure title="About" preview={preview(listing.description)}>
          <Text role="body" color={t.textSecondary}>{listing.description}</Text>
        </Disclosure>
      ) : null}

      {isScholarship ? (
        <Disclosure
          title="Scholarship details"
          preview={[
            listing.incomeCeiling != null ? `Income up to ${peso(listing.incomeCeiling)}/yr` : null,
            listing.gwaRequirement != null ? `GWA ${listing.gwaRequirement}` : null,
          ].filter(Boolean).join(' · ')}
        >
          <View style={{ gap: spacing.sm }}>
            <View>
              {listing.incomeCeiling != null ? <FactRow label="Income ceiling" value={`${peso(listing.incomeCeiling)} a year`} /> : null}
              {listing.gwaRequirement != null ? <FactRow label="Minimum GWA" value={`${listing.gwaRequirement}%`} /> : null}
              {listing.monthlyStipend != null ? <FactRow label="Monthly stipend" value={peso(listing.monthlyStipend)} /> : null}
              {listing.applicationWindow ? <FactRow label="Application window" value={listing.applicationWindow} /> : null}
            </View>
            {listing.scope || listing.province || listing.city ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {listing.scope ? <Chip label={listing.scope.charAt(0).toUpperCase() + listing.scope.slice(1)} /> : null}
                {listing.province ? <Chip label={listing.province} /> : null}
                {listing.city ? <Chip label={listing.city} /> : null}
              </View>
            ) : null}
          </View>
        </Disclosure>
      ) : null}

      {hasBenefits ? (
        <Disclosure title={isExam ? 'Coverage' : 'Benefits'} preview={benefitsPreview}>
          <View style={{ gap: spacing.sm }}>
            {listing.grantAmount ? <FactRow label="Grant amount" value={`₱${listing.grantAmount}`} /> : null}
            {listing.coverage ? (
              <Text role="body" color={t.textSecondary}>{listing.coverage}</Text>
            ) : null}
            {otherBenefits.map(b => <Bullet key={b} color={t.textSecondary}>{b}</Bullet>)}
          </View>
        </Disclosure>
      ) : null}

      <View style={{ paddingTop: spacing.lg, gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm }}>
          <Badge label={listing.isVerified ? 'Verified' : 'Unverified'} tone={listing.isVerified ? 'success' : 'neutral'} />
          <Text role="caption" color={t.textSecondary} style={{ flex: 1, minWidth: 180 }}>
            {listing.provider ? `Iskotify isn’t affiliated with or endorsed by ${listing.provider}. ` : ''}Details change every year. Check the official site before you apply.
          </Text>
        </View>
        <Button
          label="Suggest a date correction"
          variant="ghost"
          size="sm"
          onPress={() => setShowDateCorrection(true)}
          style={{ marginLeft: -spacing.lg }}
        />
      </View>
    </View>
  )

  const main = (
    <View style={{ gap: spacing.xl }}>
      {hero}
      {keyFacts}
      {actions}
      {requirementsBlock}
    </View>
  )

  return (
    <View style={{ flex: 1 }}>
      <Screen
        width={twoUp ? 'wide' : 'reading'}
        header={<DetailTopBar bare fallbackHref={fallbackHref} />}
        footer={primary ? (
          <View
            onLayout={e => setFooterHeight(e.nativeEvent.layout.height)}
            style={{ width: '100%', maxWidth: 480, alignSelf: 'center' }}
          >
            {primary}
          </View>
        ) : undefined}
      >
        {twoUp ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xxl }}>
            <View style={{ flex: 3, minWidth: 0 }}>{main}</View>
            <View style={{ flex: 2, minWidth: 0 }}>{details}</View>
          </View>
        ) : (
          <View style={{ gap: spacing.xl }}>
            {main}
            {details}
          </View>
        )}
      </Screen>

      <SuggestDateCorrectionModal
        visible={showDateCorrection}
        onClose={() => setShowDateCorrection(false)}
        listingSlug={slug}
      />
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: primary ? footerHeight + spacing.md : 0 }}>
        <Snackbar message={saveMessage} onDismiss={dismissSaveMessage} aboveTabBar={false} />
      </View>
    </View>
  )
}
