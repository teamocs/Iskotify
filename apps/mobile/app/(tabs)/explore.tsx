import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { View, RefreshControl, Platform } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { SearchMinusOutlined, Funnel1Outlined } from '@lineiconshq/free-icons'
import { AppIcon } from '../../components/icons/AppIcon'
import type { AppIconName } from '../../components/icons/names'
import { useDb } from '../../hooks/useDb'
import { useFocusListings } from '../../hooks/useFocusListings'
import { useSaveToFocus } from '../../hooks/useSaveToFocus'
import { Snackbar } from '../../components/ui/Snackbar'
import { useCourseTabOptions } from '../../hooks/useCourseTabOptions'
import { useBreakpoint } from '../../hooks/useBreakpoint'
import { listings as listingsTable, careerCourses, careerCountries as countriesTable, careerDestinations as destinationsTable } from '../../db/schema'
import { useTheme } from '../../theme/ThemeContext'
import { spacing, layout } from '../../theme/tokens'
import { SectionHeader } from '../../components/ui/SectionHeader'
import { InsetGroup, InsetRow } from '../../components/ui/InsetGroup'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { WebRefreshButton } from '../../components/ui/WebRefreshButton'
import { Screen } from '../../components/ui/Screen'
import { TabHeader } from '../../components/TabHeader'
import { GlassIconButton } from '../../components/navigation/GlassIconButton'
import { NewsFeed } from '../../components/explore/NewsFeed'
import { ListingCard } from '../../components/explore/ListingCard'
import { DateTile } from '../../components/explore/DateTile'
import { FeaturedCard } from '../../components/explore/FeaturedCard'
import { SectionRail } from '../../components/explore/SectionRail'
import { SearchField } from '../../components/explore/SearchField'
import { ExploreGrid, GridSkeleton, StaticGrid } from '../../components/explore/ExploreGrid'
import {
  dateUrgency, matchBadge, practiceScoreBadge, fmtShortDate, truncateQuery, officialSourceLine, pickFeatured, SECTION_SEARCH,
  type BadgeSpec,
  daysUntilDate,
} from '../../components/explore/exploreModel'
import { parseExploreSection, type ExploreSection } from '../../components/navigation/destinations'
import { usesSystemTabBar } from '../../components/navigation/systemTabBar'
import { SchoolsDirectory } from '../../components/schools/SchoolsDirectory'
import { listRunnableBlueprints } from '../../services/examBlueprints'
import { getSettings } from '../../services/settings'
import { getListingMockBest, getListingAccuracy } from '../../services/homeAggregates'
import { matchScholarship, scholarshipProfileIncomplete, studentProfileFromSettings } from '../../utils/scholarshipMatch'
import type { MatchInput, MatchStatus, StudentProfile } from '../../utils/scholarshipMatch'
import { searchListings, rankForDisplay, type SearchableListing } from '../../utils/listingSearch'
import { canonicalizeRegion } from '../../utils/region'
import { cachedQuery, subscribe } from '../../services/queryCache'
import { aggregateDestinationCountries } from '../../utils/destinationCountries'
import type { CountryWithCount } from '../../utils/destinationCountries'
import type { CourseTabOption } from '../../utils/courseTabs'
import { useSyncStatus } from '../../hooks/useSyncStatus'
import { useRefresh } from '../../hooks/useRefresh'
import { useUpdatedAgo } from '../../hooks/useUpdatedAgo'
import { useSyncSettled } from '../../components/explore/useSyncSettled'
import { useLatestRequest } from '../../components/explore/useLatestRequest'

// ── Types ────────────────────────────────────────────────────────────────────

// Explore sections: the four former Lists tabs plus News & dates (the former
// Updates tab). Keys double as the ?section= / legacy ?tab= deep-link values.
type Tab = ExploreSection
type LoadStatus = 'loading' | 'ready' | 'error'

interface ListingRow extends SearchableListing {
  id: string
  slug: string
  title: string
  type: string
  examDate: number | null
  deadline: number | null
  region: string
  provider: string
  externalUrl: string | null
  province: string | null
  city: string | null
  scope: string | null
  isVerified: boolean | null
  incomeCeiling: number | null
  gwaRequirement: number | null
  serviceObligationYears: number | null
  scholarshipMeta: string | null
  targetCourses: string[]
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function parseStrArray(s: string | null | undefined): string[] {
  try { const v = JSON.parse(s ?? '[]'); return Array.isArray(v) ? v.map(String) : [] } catch { return [] }
}

function toMatchInput(l: ListingRow): MatchInput {
  let meta: Record<string, unknown> = {}
  try { meta = JSON.parse(l.scholarshipMeta || '{}') } catch { /* ignore */ }
  return {
    scope: (l.scope as MatchInput['scope']) || 'national',
    isVerified: !!l.isVerified,
    incomeCeiling: l.incomeCeiling ?? null,
    gwaRequirement: l.gwaRequirement ?? null,
    serviceObligationYears: l.serviceObligationYears ?? null,
    province: l.province ?? null,
    city: l.city ?? null,
    targetYearLevels: [],
    hucExcluded: !!meta.huc_excluded,
  }
}

/** The next exam first, then dates to be announced, then exams already held (latest first). */
function byExamDate(a: ListingRow, b: ListingRow): number {
  const rank = (l: ListingRow) => {
    const left = daysUntilDate(l.examDate)
    return left == null ? 1 : left >= 0 ? 0 : 2
  }
  const r = rank(a)
  if (r !== rank(b)) return r - rank(b)
  return r === 2 ? (b.examDate ?? 0) - (a.examDate ?? 0) : (a.examDate ?? 0) - (b.examDate ?? 0)
}

// ── Module-scope statics ──────────────────────────────────────────────────────

// "Universities" is labelled "Schools & exams": entrance exams (UPCAT dates,
// mocks) live in it, so a student looking for an exam finds it here.
const TAB_LABELS: { key: Tab; label: string; icon: AppIconName }[] = [
  { key: 'universities', label: 'Schools & exams', icon: 'school' },
  { key: 'scholarships', label: 'Scholarships', icon: 'scholarship' },
  { key: 'courses', label: 'Courses', icon: 'book' },
  { key: 'destinations', label: 'Destinations', icon: 'globe' },
  { key: 'news', label: 'News & dates', icon: 'news' },
]

/** "National" on every row says nothing: it is spoken, and drawn only when it narrows who can apply. */
const localRegion = (region: string) => (/^national$/i.test(region.trim()) ? null : region)


const listingKey = (l: ListingRow) => l.id
const courseKey = (c: CourseTabOption) => c.courseTab
const countryKey = (c: CountryWithCount) => c.code
const openListing = (slug: string) => router.push(`/listings/${slug}`)
const openCourse = (courseTab: string) => router.push(`/schools/course/${courseTab}` as never)
const openCountry = (code: string) => router.push(`/career/country/${code}` as never)

const renderCourse = (opt: CourseTabOption) => (
  <ListingCard
    icon="book"
    title={opt.label}
    onPress={() => openCourse(opt.courseTab)}
    accessibilityHint="Opens the top schools for this course"
  />
)

const renderCountry = (c: CountryWithCount) => (
  <ListingCard
    icon="globe"
    title={c.name}
    meta={c.courseCount > 0
      ? `${c.region} · ${c.courseCount} course${c.courseCount === 1 ? '' : 's'} in demand`
      : c.region}
    onPress={() => openCountry(c.code)}
    accessibilityHint="Opens careers in this country"
  />
)

// ── Component ─────────────────────────────────────────────────────────────────

export default function ExploreScreen() {
  const db = useDb()
  const focus = useFocusListings()
  const { focusListings } = focus
  const { saved, toggle: toggleSave, message: saveMessage, dismiss: dismissSaveMessage } = useSaveToFocus(focus)
  // Focus priority by slug, stable while the Focus list is, so renderExam is
  // not re-created on every render (the hook's getPriority is).
  const focusPriority = useMemo(
    () => new Map(focusListings.map(f => [f.slug, f.priority])),
    [focusListings],
  )
  const { theme: t } = useTheme()
  const insets = useSafeAreaInsets()
  const bp = useBreakpoint()
  const sync = useSyncStatus()
  const syncSettled = useSyncSettled()

  // Desktop web swaps the bottom tab bar for the sidebar: no clearance there.
  // iOS: the system tab bar insets the section list itself (it leads the tree).
  const systemBar = usesSystemTabBar()
  const listBottom = systemBar
    ? spacing.xl
    : insets.bottom + (Platform.OS === 'web' && bp === 'expanded' ? spacing.xl : layout.capsuleClearance)

  // ── Listings state (Schools & exams + Scholarships) ──────────────────────
  const [all, setAll] = useState<ListingRow[]>([])
  const [listStatus, setListStatus] = useState<LoadStatus>('loading')
  const [profile, setProfile] = useState<StudentProfile>({})
  const [userRegion, setUserRegion] = useState<string>('')
  const [userClusters, setUserClusters] = useState<Set<string>>(new Set())
  const [blueprintSlugs, setBlueprintSlugs] = useState<Set<string>>(new Set())
  // Per-exam practice score (getListingMockBest, falling back to listingAccuracy) —
  // the same source the Today exam tiles use, so the numbers agree.
  const [listingMockBest, setListingMockBest] = useState<Map<string, number>>(new Map())
  const [listingAccuracy, setListingAccuracy] = useState<Record<string, number>>({})

  // ── Destinations state ────────────────────────────────────────────────────
  const [destCountries, setDestCountries] = useState<CountryWithCount[]>([])
  const [destStatus, setDestStatus] = useState<LoadStatus | 'idle'>('idle')

  // ── Section + search state ────────────────────────────────────────────────
  const params = useLocalSearchParams<{ tab?: string; section?: string }>()
  const tabParam = params.section ?? params.tab
  const [tab, setTab] = useState<Tab>(() => parseExploreSection(tabParam) ?? 'universities')
  const [query, setQuery] = useState('')

  // School filters live on a sheet; the header's Filters button opens it.
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filterCount, setFilterCount] = useState(0)


  // The section showing, readable from effects keyed on the URL alone.
  const tabRef = useRef(tab)
  // Sections we wrote to the URL whose echo has not come back yet, oldest first.
  const pendingEchoes = useRef<Tab[]>([])

  /** Show a section with a fresh search. False when it is already showing. */
  const showSection = useCallback((next: Tab): boolean => {
    if (tabRef.current === next) return false
    tabRef.current = next
    setTab(next)
    setQuery('')
    return true
  }, [])

  // ?section= (or legacy ?tab=) → section, for a deep link, a web refresh or a
  // new push. The router applies our own setParams on a later render, so the
  // param can lag: after two quick taps it echoes the first section while the
  // second is showing. Echoes of our writes are consumed, never re-applied;
  // only a value we did not write moves the section.
  useEffect(() => {
    const parsed = parseExploreSection(tabParam)
    if (!parsed) return
    const echoAt = pendingEchoes.current.indexOf(parsed)
    if (echoAt !== -1) {
      pendingEchoes.current = pendingEchoes.current.slice(echoAt + 1)
      return
    }
    pendingEchoes.current = []
    showSection(parsed)
  }, [tabParam, showSection])

  // ── Courses (shared hook) ─────────────────────────────────────────────────
  const { targetOptions: courseTargetOptions, allOptions: courseAllOptions, loading: courseLoading } = useCourseTabOptions()

  // ── Data loading ──────────────────────────────────────────────────────────

  // Focus, sync settled, pull-to-refresh and retry can overlap: apply only the
  // newest read, and nothing after unmount.
  const beginListingsLoad = useLatestRequest()
  const loadListings = useCallback(async () => {
    const isCurrent = beginListingsLoad()
    try {
      const [rows, settings, ccRows, runnable, mockBestRows, accuracyRows] = await Promise.all([
        db.select({
          id: listingsTable.id, slug: listingsTable.slug, title: listingsTable.title,
          type: listingsTable.type, examDate: listingsTable.examDate, deadline: listingsTable.deadline, region: listingsTable.region,
          provider: listingsTable.provider, externalUrl: listingsTable.externalUrl,
          province: listingsTable.province, city: listingsTable.city, scope: listingsTable.scope,
          isVerified: listingsTable.isVerified, incomeCeiling: listingsTable.incomeCeiling,
          gwaRequirement: listingsTable.gwaRequirement, serviceObligationYears: listingsTable.serviceObligationYears,
          scholarshipMeta: listingsTable.scholarshipMeta, targetCourses: listingsTable.targetCourses,
        }).from(listingsTable),
        getSettings(db),
        db.select({ courseId: careerCourses.courseId, cluster: careerCourses.cluster }).from(careerCourses),
        // Runnable, not just published: a mock with no questions yet is not "available".
        listRunnableBlueprints(db),
        getListingMockBest(db),
        getListingAccuracy(db),
      ])
      if (!isCurrent()) return
      setListingMockBest(new Map(mockBestRows.map(r => [r.listingSlug, r.bestPct])))
      setListingAccuracy(Object.fromEntries(
        accuracyRows.filter(r => r.total > 0).map(r => [r.listingSlug, Math.round((r.ok / r.total) * 100)]),
      ))
      // The local target_courses column stores a JSON array of cluster names (or ["all"]).
      setAll(rows.map(r => ({ ...r, targetCourses: parseStrArray(r.targetCourses as unknown as string) })) as ListingRow[])
      setUserRegion(settings.schoolRegion ?? '')

      // The student's target courses → their course clusters (search ranking).
      const clusterByCourse = new Map<string, string>()
      for (const c of ccRows) if (c.cluster) clusterByCourse.set(c.courseId, c.cluster)
      let userCourses: { careerCourseId?: string | null }[] = []
      try { const v = JSON.parse(settings.targetCourses ?? '[]'); if (Array.isArray(v)) userCourses = v } catch { /* ignore */ }
      const uClusters = new Set<string>()
      for (const uc of userCourses) {
        const cl = uc.careerCourseId ? clusterByCourse.get(uc.careerCourseId) : undefined
        if (cl) uClusters.add(cl)
      }
      setUserClusters(uClusters)
      setBlueprintSlugs(new Set(runnable.map(b => b.slug)))
      // Income and GWA only count while the student has consented to their use.
      setProfile(studentProfileFromSettings(settings))
      setListStatus('ready')
    } catch (e) {
      if (!isCurrent()) return
      console.warn('[explore] listings load failed:', e)
      setListStatus('error')
    }
  }, [db, beginListingsLoad])

  const retryListings = useCallback(() => {
    setListStatus('loading')
    void loadListings()
  }, [loadListings])

  const loadDestinations = useCallback(async () => {
    // No early return when loaded: the cache-invalidation subscriber below must
    // be able to force a re-fetch after the web sync lands. cachedQuery dedupes.
    try {
      const [countryRows, destRows] = await cachedQuery(
        'lists:destinations-meta',
        300_000,
        () => Promise.all([
          db.select({ code: countriesTable.code, name: countriesTable.name, region: countriesTable.region }).from(countriesTable),
          db.select({ courseId: destinationsTable.courseId, country: destinationsTable.country }).from(destinationsTable),
        ]),
      )
      const countries = (countryRows as { code: string; name: string | null; region: string | null }[]).map(c => ({
        code: c.code, name: c.name ?? c.code, region: c.region ?? '',
      }))
      const dests = (destRows as { courseId: string | null; country: string | null }[])
        .filter((d): d is { courseId: string; country: string } => !!d.courseId && !!d.country)
      setDestCountries(aggregateDestinationCountries(countries, dests))
      setDestStatus('ready')
    } catch (e) {
      console.warn('[explore] destinations load failed:', e)
      setDestStatus('error')
    }
  }, [db])

  useFocusEffect(useCallback(() => {
    void loadListings()
  }, [loadListings]))

  // A sync that finishes while Explore is open (the first web session, a
  // refresh elsewhere) re-reads the catalog it just wrote.
  useEffect(() => {
    if (syncSettled > 0) void loadListings()
  }, [syncSettled, loadListings])

  // Destinations load lazily, on the first visit to that section.
  useEffect(() => {
    if (tab === 'destinations' && destStatus === 'idle') {
      setDestStatus('loading')
      void loadDestinations()
    }
  }, [tab, destStatus, loadDestinations])

  // Re-fetch destinations when the catalog cache is invalidated (e.g. after the
  // web fire-and-forget sync completes), so a section visited before sync
  // landed doesn't stay stuck on empty.
  useEffect(() => {
    const unsub = subscribe('lists:destinations-meta', () => { void loadDestinations() })
    return unsub
  }, [loadDestinations])

  const [newsRefreshKey, setNewsRefreshKey] = useState(0)
  const reload = useCallback(async () => {
    setNewsRefreshKey(k => k + 1)
    await loadListings()
    // Destinations re-read themselves when a sync clears their cache; only a failed read needs a push.
    setDestStatus(s => (s === 'error' ? 'idle' : s))
  }, [loadListings])
  const { refreshing, refresh: onRefresh } = useRefresh(reload)
  const updatedAgo = useUpdatedAgo()

  // ── Derived data ──────────────────────────────────────────────────────────

  // Entrance exams (minus the general-practice fallback, reachable from any
  // school) and scholarships.
  const exams = useMemo(
    () => all.filter(l => l.type === 'exam' && l.slug !== 'general-cet').sort(byExamDate),
    [all],
  )
  const scholarships = useMemo(() => all.filter(l => l.type === 'scholarship'), [all])

  const matchStatusMap = useMemo<Map<string, MatchStatus>>(() => {
    const map = new Map<string, MatchStatus>()
    for (const l of scholarships) map.set(l.id, matchScholarship(toMatchInput(l), profile).status)
    return map
  }, [scholarships, profile])

  // The featured cards: the next open deadline the catalog holds (none → no card).
  // Keyed on the day, so a deadline that passes at midnight drops out.
  const today = new Date().toDateString()
  const featuredScholarship = useMemo(
    () => pickFeatured(scholarships, 'scholarship', Date.now(), l => matchStatusMap.get(l.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- today re-picks once a day
    [scholarships, matchStatusMap, today],
  )
  // eslint-disable-next-line react-hooks/exhaustive-deps -- today re-picks once a day
  const featuredExam = useMemo(() => pickFeatured(exams, 'exam'), [exams, today])

  const keywordResults = useMemo(
    () => searchListings(scholarships, query, userRegion) as ListingRow[],
    [scholarships, query, userRegion],
  )

  // Scholarships shown: keyword results in the profile-first display order;
  // with no query, eligible and maybe first, then by title.
  const scholarshipData = useMemo(() => {
    if (query.trim()) {
      return rankForDisplay(keywordResults, {
        tab: 'scholarships', query, profile, clusters: userClusters, region: userRegion, now: Date.now(),
      })
    }
    const rank = (s: MatchStatus | undefined) => (s === 'eligible' ? 0 : s === 'maybe' ? 1 : 2)
    return [...scholarships].sort((a, b) => {
      const ra = rank(matchStatusMap.get(a.id)); const rb = rank(matchStatusMap.get(b.id))
      if (ra !== rb) return ra - rb
      return a.title.localeCompare(b.title)
    })
  }, [query, keywordResults, scholarships, matchStatusMap, profile, userClusters, userRegion])

  const clearQuery = useCallback(() => setQuery(''), [])

  // A section switch writes ?section= (dropping a legacy ?tab=), so a web
  // refresh, a bookmark or a shared link reopens the same section. setParams
  // replaces the current entry rather than pushing one: sections behave like
  // tabs, so Back leaves Explore instead of stepping through every section.
  const onChangeTab = useCallback((next: Tab) => {
    if (!showSection(next)) return
    pendingEchoes.current.push(next)
    router.setParams({ section: next, tab: undefined })
  }, [showSection])

  const filteredCourseTargets = useMemo<CourseTabOption[]>(() => {
    const q = query.trim().toLowerCase()
    return q ? courseTargetOptions.filter(o => o.label.toLowerCase().includes(q)) : courseTargetOptions
  }, [courseTargetOptions, query])

  const filteredCourseAll = useMemo<CourseTabOption[]>(() => {
    const q = query.trim().toLowerCase()
    return q ? courseAllOptions.filter(o => o.label.toLowerCase().includes(q)) : courseAllOptions
  }, [courseAllOptions, query])

  const filteredDestinations = useMemo<CountryWithCount[]>(() => {
    const q = query.trim().toLowerCase()
    return q ? destCountries.filter(c => c.name.toLowerCase().includes(q)) : destCountries
  }, [destCountries, query])

  // ── Row renderers (stable while their inputs are) ─────────────────────────

  const renderExam = useCallback((l: ListingRow) => {
    const hasMock = blueprintSlugs.has(l.slug)
    const score = hasMock ? practiceScoreBadge(listingMockBest.get(l.slug), listingAccuracy[l.slug]) : null
    const p = focusPriority.get(l.slug) ?? null
    const badges: BadgeSpec[] = []
    const soon = dateUrgency(l.examDate)
    if (soon) badges.push(soon)
    if (hasMock) {
      badges.push(score ?? { label: 'Mock exam available', tone: 'neutral' })
    } else if (p !== null) {
      badges.push({ label: `Focus #${p}`, tone: 'accent' })
    }
    const region = localRegion(l.region)
    return (
      <ListingCard
        icon={l.examDate ? undefined : 'school'}
        leading={l.examDate ? <DateTile date={l.examDate} /> : undefined}
        title={l.title}
        spoken={[l.examDate ? `Exam ${fmtShortDate(l.examDate)}` : null, region ? null : l.region].filter(Boolean).join(', ')}
        meta={[l.examDate ? null : 'Exam date TBA', region].filter(Boolean).join(' · ')}
        source={officialSourceLine(l.externalUrl)}
        badges={badges}
        onPress={() => openListing(l.slug)}
        saved={saved.has(l.slug)}
        onToggleSave={() => toggleSave(l.slug)}
        accessibilityHint="Opens the exam: dates, requirements and mock practice"
      />
    )
  }, [blueprintSlugs, listingMockBest, listingAccuracy, focusPriority, saved, toggleSave])

  const renderScholarship = useCallback((l: ListingRow) => {
    const badges: BadgeSpec[] = []
    const soon = dateUrgency(l.deadline)
    if (soon) badges.push(soon)
    const match = matchBadge(matchStatusMap.get(l.id) ?? 'unknown')
    if (match) badges.push(match)
    const region = localRegion(l.region)
    return (
      <ListingCard
        icon={l.deadline ? undefined : 'scholarship'}
        leading={l.deadline ? <DateTile date={l.deadline} /> : undefined}
        title={l.title}
        spoken={[l.deadline ? `Apply by ${fmtShortDate(l.deadline)}` : null, region ? null : l.region].filter(Boolean).join(', ')}
        meta={[l.provider, region].filter(Boolean).join(' · ')}
        source={officialSourceLine(l.externalUrl)}
        badges={badges}
        onPress={() => openListing(l.slug)}
        saved={saved.has(l.slug)}
        onToggleSave={() => toggleSave(l.slug)}
        accessibilityHint="Opens the scholarship: deadline, eligibility and how to apply"
      />
    )
  }, [matchStatusMap, saved, toggleSave])

  // ── Section bodies ────────────────────────────────────────────────────────

  const refresh = (
    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.accent} colors={[t.accent]} progressBackgroundColor={t.surface} />
  )

  const noMatches = (what: string) => (
    <EmptyState
      icon={<Lineicons icon={SearchMinusOutlined} size={26} color={t.textSecondary} />}
      title={`No matches for “${truncateQuery(query)}”`}
      body={`Try fewer or different words to find ${what}.`}
      actionLabel="Clear search"
      onAction={clearQuery}
    />
  )

  const profileIncomplete = scholarshipProfileIncomplete({
    gwa: profile.gwa ?? null, province: profile.province ?? null, incomeBracket: profile.incomeBracket ?? null,
  })

  // Schools & exams: the focusable entrance exams pinned above the directory
  // (tap one → its page → Add to Focus). Hidden while searching the directory.
  const examsHeader = query.trim() ? null : listStatus === 'error' ? (
    <ErrorState title="Couldn't load entrance exams" onRetry={retryListings} />
  ) : listStatus === 'loading' ? (
    <GridSkeleton label="Loading entrance exams" count={3} />
  ) : exams.length > 0 ? (
    <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
      {featuredExam?.deadline ? (
        <View style={{ marginBottom: spacing.sm }}>
          <FeaturedCard
            eyebrow="Next application deadline"
            title={featuredExam.title}
            deadline={featuredExam.deadline}
            provider={featuredExam.provider}
            externalUrl={featuredExam.externalUrl}
            onPress={() => openListing(featuredExam.slug)}
            accessibilityHint="Opens the exam: dates, requirements and mock practice"
          />
        </View>
      ) : null}
      <SectionHeader title="Entrance exams" subtitle={exams.some(e => e.examDate) ? 'Dates shown are exam days' : undefined} />
      <StaticGrid items={exams} keyExtractor={listingKey} renderItem={renderExam} />
      <View style={{ marginTop: spacing.md }}>
        <SectionHeader title="All schools" />
      </View>
    </View>
  ) : null

  let body: React.ReactNode
  if (tab === 'news') {
    body = <NewsFeed refreshKey={newsRefreshKey} refreshControl={refresh} />
  } else if (tab === 'universities') {
    body = (
      <SchoolsDirectory
        query={query}
        onClearQuery={clearQuery}
        bottomInset={listBottom}
        defaultRegion={userRegion ? canonicalizeRegion(userRegion) : null}
        listHeader={examsHeader}
        refreshControl={refresh}
        filtersOpen={filtersOpen}
        onCloseFilters={() => setFiltersOpen(false)}
        onFilterCountChange={setFilterCount}
      />
    )
  } else if (tab === 'scholarships') {
    const firstSync = sync.isSyncing && !sync.firstSyncDone && scholarships.length === 0
    if (listStatus === 'loading' || firstSync) {
      body = <GridSkeleton label="Loading scholarships" />
    } else if (listStatus === 'error') {
      body = <ErrorState title="Couldn't load scholarships" onRetry={retryListings} />
    } else {
      const q = query.trim()
      const eligible = scholarshipData.reduce((n, l) => (matchStatusMap.get(l.id) === 'eligible' ? n + 1 : n), 0)
      const featured = !q && featuredScholarship?.deadline ? featuredScholarship : null
      const header = (
        <View style={{ gap: spacing.md, marginBottom: spacing.sm }}>
          {featured ? (
            <FeaturedCard
              eyebrow={matchStatusMap.get(featured.id) === 'eligible' ? 'Next deadline you qualify for' : 'Next scholarship deadline'}
              title={featured.title}
              deadline={featured.deadline!}
              provider={featured.provider}
              externalUrl={featured.externalUrl}
              onPress={() => openListing(featured.slug)}
              accessibilityHint="Opens the scholarship: deadline, eligibility and how to apply"
            />
          ) : null}
          {!q && profileIncomplete ? <ProfileNudge /> : null}
          {q && scholarshipData.length > 0 ? (
            <SectionHeader
              title={`Top scholarships matching "${truncateQuery(q)}"`}
              subtitle={profileIncomplete ? undefined : `You match ${eligible} of ${scholarshipData.length}`}
            />
          ) : null}
          {!q && scholarshipData.length > 0 ? (
            <SectionHeader
              title="All scholarships"
              subtitle={scholarshipData.some(l => l.deadline) ? 'Dates shown are application deadlines' : undefined}
            />
          ) : null}
        </View>
      )
      body = (
        <ExploreGrid
          data={scholarshipData}
          keyExtractor={listingKey}
          renderItem={renderScholarship}
          ListHeaderComponent={header}
          refreshControl={refresh}
          contentContainerStyle={{ paddingBottom: listBottom }}
          ListEmptyComponent={q ? noMatches('a scholarship') : (
            <EmptyState
              icon={<AppIcon name="scholarship" size={26} color={t.textSecondary} />}
              title="No scholarships yet"
              body="Scholarships appear here once the catalog syncs. Pull down, or use Refresh, to check again."
            />
          )}
        />
      )
    }
  } else if (tab === 'courses') {
    if (courseLoading) {
      body = <GridSkeleton label="Loading courses" />
    } else {
      const header = (
        <View style={{ gap: spacing.sm }}>
          {filteredCourseTargets.length > 0 ? (
            <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
              <SectionHeader title="Your target courses" />
              <StaticGrid items={filteredCourseTargets} keyExtractor={courseKey} renderItem={renderCourse} />
            </View>
          ) : null}
          {filteredCourseAll.length > 0 ? <SectionHeader title="All courses" subtitle="Top schools by PRC board-exam results" /> : null}
        </View>
      )
      body = (
        <ExploreGrid
          data={filteredCourseAll}
          keyExtractor={courseKey}
          renderItem={renderCourse}
          ListHeaderComponent={header}
          refreshControl={refresh}
          contentContainerStyle={{ paddingBottom: listBottom }}
          ListEmptyComponent={query.trim() ? noMatches('a course') : (
            <EmptyState
              icon={<AppIcon name="book" size={26} color={t.textSecondary} />}
              title="No courses yet"
              body="The course list appears once the catalog syncs."
            />
          )}
        />
      )
    }
  } else {
    if (destStatus === 'loading' || destStatus === 'idle') {
      body = <GridSkeleton label="Loading destinations" />
    } else if (destStatus === 'error') {
      body = <ErrorState title="Couldn't load destinations" onRetry={() => { setDestStatus('loading'); void loadDestinations() }} />
    } else {
      body = (
        <ExploreGrid
          data={filteredDestinations}
          keyExtractor={countryKey}
          renderItem={renderCountry}
          ListHeaderComponent={filteredDestinations.length > 0 ? (
            <View style={{ marginBottom: spacing.sm }}>
              <SectionHeader title="Where your course can take you" subtitle="Countries hiring Filipino graduates, by course demand" />
            </View>
          ) : null}
          refreshControl={refresh}
          contentContainerStyle={{ paddingBottom: listBottom }}
          ListEmptyComponent={query.trim() ? noMatches('a country') : (
            <EmptyState
              icon={<AppIcon name="globe" size={26} color={t.textSecondary} />}
              title="No destinations yet"
              body="Career destinations appear once the catalog syncs."
            />
          )}
        />
      )
    }
  }

  const search = tab === 'news' ? null : SECTION_SEARCH[tab]

  // ── Render ────────────────────────────────────────────────────────────────

  // The large title stays fixed above the section rail and the five section
  // lists (it does not collapse into the band here): each section owns its
  // own list, and the rail must stay pinned while any of them scrolls.
  const header = (
    <TabHeader
      title="Explore"
      eyebrow={updatedAgo ?? 'Schools, scholarships, exams'}
      actions={(
        <>
          <WebRefreshButton onRefresh={onRefresh} refreshing={refreshing} iconOnly={bp === 'compact'} />
          {tab === 'universities' ? (
            <GlassIconButton
              testID="explore-filters"
              icon={Funnel1Outlined}
              accessibilityLabel={filterCount > 0 ? `Filters, ${filterCount} on` : 'Filters'}
              accessibilityHint="Filter schools by type, region and free tuition"
              onPress={() => setFiltersOpen(true)}
            />
          ) : null}
        </>
      )}
    />
  )

  const controls = (
    <>
      <View style={{ paddingBottom: spacing.sm }}>
        <SectionRail
          testID="explore-sections"
          sections={TAB_LABELS}
          value={tab}
          onChange={onChangeTab}
          accessibilityLabel="Explore sections"
        />
      </View>

      {search ? (
        <View style={{ gap: spacing.xs, paddingBottom: spacing.md }}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder={search.placeholder}
            accessibilityLabel={search.label}
          />
        </View>
      ) : null}
    </>
  )

  const bodyView = <View style={{ flex: 1 }}>{body}</View>

  // iOS native tabs minimize the bar for (and inset) only the scroll view in
  // the screen's first-descendant chain. So on iOS the section list comes
  // first in the tree and column-reverse lays the fixed header, rail and
  // field out above it: the same picture, with the list leading the chain.
  // Android and web keep the original order.
  //
  // TODO(P2b device check): VoiceOver order here. UIKit is expected to read
  // the header, rail and field before the list (top to bottom on screen),
  // but the tree order is list first. RN 0.83's experimental_accessibilityOrder
  // (nativeIDs: header, chips, field, body) would pin it, but it is not in
  // 0.83's public TypeScript types and is gated off by the
  // enableAccessibilityOrder feature flag (default false), so it would be a
  // no-op. Revisit when it ships; until then verify on a device.
  if (systemBar) {
    return (
      <>
        <Screen scroll={false} width="wide">
          <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
            <View style={{ flex: 1, flexDirection: 'column-reverse' }}>
              {bodyView}
              <View>
                {header}
                {controls}
              </View>
            </View>
          </KeyboardAvoidingView>
        </Screen>
        <Snackbar message={saveMessage} onDismiss={dismissSaveMessage} />
      </>
    )
  }

  return (
    <>
      <Screen scroll={false} width="wide" header={header}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          {controls}
          {bodyView}
        </KeyboardAvoidingView>
      </Screen>
      <Snackbar message={saveMessage} onDismiss={dismissSaveMessage} />
    </>
  )
}

/** One next step when the scholarship profile is missing: complete it. */
function ProfileNudge() {
  return (
    <InsetGroup inset={false}>
      <InsetRow
        icon="scholarship"
        title="Add your details to see your matches."
        accessibilityHint="Opens your scholarship details: GWA, family income and province"
        onPress={() => router.push('/profile/scholarship-info')}
      />
    </InsetGroup>
  )
}
