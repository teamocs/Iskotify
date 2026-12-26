import { useState, useEffect, useCallback } from 'react'
import { View, Text, Pressable } from 'react-native'
import { router, useFocusEffect } from 'expo-router'
import { goBackOr } from '../../../components/explore/DetailTopBar'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { ChevronLeftOutlined } from '@lineiconshq/free-icons'
import { useDb } from '../../../hooks/useDb'
import { useFirstDownload } from '../../../hooks/useFirstDownload'
import { getExamBlueprint, getRunnableCountsByCategory, listPublishedBlueprintSlugs, type ExamBlueprint } from '../../../services/examBlueprints'
import { plannedItemCount, examMinutes } from '../../../utils/examBuilder'
import { mockCoverage, type MockCoverage } from '../../../utils/mockCoverage'
import { getListingMockBest, getListingAccuracy } from '../../../services/homeAggregates'
import { listUnfinishedExams, type UnfinishedExam } from '../../../services/examRuns'
import { StillDownloading } from '../../../components/StillDownloading'
import { AppIcon } from '../../../components/icons/AppIcon'
import { Screen } from '../../../components/ui/Screen'
import { ListRow } from '../../../components/ui/ListRow'
import { StatNumber } from '../../../components/ui/StatNumber'
import { Skeleton } from '../../../components/ui/Skeleton'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { focusRing, type WebPressableState } from '../../../components/ui/a11y'
import { useTheme } from '../../../theme/ThemeContext'
import { radius, spacing, iosTextStyle } from '../../../theme/tokens'

type Row = { bp: ExamBlueprint; best: number | null; ready: boolean; items: number; coverage: MockCoverage }
type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; rows: Row[] }

function length(minutes: number): string {
  return minutes < 60 ? `${minutes} min` : `${Math.round((minutes / 60) * 10) / 10} h`
}

/** "Resume, 12 of 180 answered"; a run whose clock ran out can only be handed in. */
function unfinishedLabel(run: UnfinishedExam): string {
  return `${run.expired ? 'Time ran out' : 'Resume'}, ${run.answered} of ${run.total} answered`
}

/**
 * Every published mock exam (Practice → Mock exams → See all). Best score is a
 * plain number in the same neutral style for every exam: no red/amber/green
 * verdict (the same rule PR #28 applied to results).
 */
export default function ExamPicker() {
  const db = useDb()
  const { theme: t } = useTheme()
  const [state, setState] = useState<Load>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    void (async () => {
      try {
        const [slugs, mockBestRows, accuracyRows] = await Promise.all([
          listPublishedBlueprintSlugs(db),
          getListingMockBest(db),
          getListingAccuracy(db),
        ])
        const loaded = (await Promise.all(slugs.map(slug => getExamBlueprint(db, slug))))
          .filter((b): b is ExamBlueprint => b !== null)
        // Readiness: best mock %, falling back to listing accuracy (blueprint.slug IS the listing slug).
        // A published blueprint is only "ready" when it would build at least one item. Items are
        // what the prestart will build (sum of min(item_count, runnable), empty sections out),
        // from a count query: never every question row just to size a list.
        const cats = Array.from(new Set(loaded.flatMap(b => b.sections.map(s => s.skillCategory))))
        const counts = await getRunnableCountsByCategory(db, cats)
        const best = new Map(mockBestRows.map(r => [r.listingSlug, r.bestPct]))
        const acc = new Map(accuracyRows.filter(r => r.total > 0).map(r => [r.listingSlug, Math.round((r.ok / r.total) * 100)]))
        if (!cancelled) {
          setState({
            status: 'ready',
            rows: loaded.map(bp => {
              const items = plannedItemCount(bp.sections, counts)
              // Honest availability: "Full mock ready" / "Partial — N of M sections" (or "fewer items per section") / "Coming soon".
              const coverage = mockCoverage(bp.sections, counts)
              return { bp, best: best.get(bp.slug) ?? acc.get(bp.slug) ?? null, ready: items > 0, items, coverage }
            }),
          })
        }
      } catch (e) {
        console.warn('[practice/exam] load failed:', e)
        if (!cancelled) setState({ status: 'error' })
      }
    })()
    return () => { cancelled = true }
  }, [db, attempt])

  // Opened before the first download finished: no exam to take may only mean "not yet".
  const empty = state.status === 'ready' && !state.rows.some(r => r.ready)
  const download = useFirstDownload(empty, () => setAttempt(n => n + 1))

  // Read again on every visit: the student comes back here from the exam itself.
  const [unfinished, setUnfinished] = useState<Map<string, UnfinishedExam>>(new Map())
  useFocusEffect(useCallback(() => {
    let cancelled = false
    listUnfinishedExams(db, Date.now())
      .then(runs => { if (!cancelled) setUnfinished(runs) })
      .catch(e => console.warn('[practice/exam] unfinished runs failed:', e))
    return () => { cancelled = true }
  }, [db]))

  const back = (
    <Pressable
      onPress={() => goBackOr('/practice')}
      accessibilityRole="button"
      accessibilityLabel="Back"
      style={(s) => {
        const { pressed, focused } = s as WebPressableState
        return [
          { width: 44, height: 44, marginLeft: -spacing.sm, borderRadius: radius.capsule, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? t.surface2 : 'transparent' },
          focusRing(t.focusRing, focused),
        ]
      }}
    >
      <Lineicons icon={ChevronLeftOutlined} size={24} color={t.textSecondary} />
    </Pressable>
  )

  return (
    <Screen header={<View style={{ paddingTop: spacing.sm }}>{back}</View>}>
      <View style={{ gap: spacing.lg, paddingTop: spacing.xs }}>
        <View style={{ gap: spacing.xs }}>
          <Text accessibilityRole="header" style={iosTextStyle('title1', t.textPrimary)} maxFontSizeMultiplier={1.4}>Mock exams</Text>
          <Text style={iosTextStyle('body', t.textSecondary)} maxFontSizeMultiplier={1.8}>
            Full-length, timed practice. Each one also has a 30-minute Study Sprint.
          </Text>
        </View>

        {state.status === 'loading' || (empty && download === 'checking') ? (
          <View accessible accessibilityLabel="Loading mock exams" aria-busy style={{ gap: spacing.sm }}>
            {[0, 1, 2].map(i => <Skeleton key={i} height={64} radius={radius.group} />)}
          </View>
        ) : state.status === 'error' ? (
          <ErrorState title="Couldn't load mock exams" onRetry={() => setAttempt(n => n + 1)} />
        ) : empty && download === 'downloading' ? (
          <StillDownloading title="Getting the mock exams ready" />
        ) : state.rows.length === 0 ? (
          <EmptyState
            icon={<AppIcon name="mock" />}
            title="No mock exams yet"
            body="Mock exams appear here as soon as they are published. Subjects and drills are ready in the meantime."
          />
        ) : (
          <View style={{ backgroundColor: t.surface, borderRadius: radius.group, borderCurve: 'continuous', overflow: 'hidden' }}>
            {state.rows.map(({ bp, best, ready, items, coverage }, i) => {
              const run = unfinished.get(bp.slug)
              const detail = run ? unfinishedLabel(run) : null
              // Said only when something is missing: a whole mock needs no label.
              const partial = coverage.kind === 'partial' ? coverage.label : null
              const size = `${items} items`
              const time = length(examMinutes(bp))
              return (
              <View key={bp.slug} style={i === 0 ? undefined : { borderTopWidth: 1, borderTopColor: t.divider }}>
                {ready ? (
                <ListRow
                  title={bp.name}
                  subtitle={detail ?? [partial, size, time].filter(Boolean).join(' · ')}
                  accessibilityLabel={[bp.name, detail, partial, size, time, best != null ? `best ${best}%` : run ? 'no score yet' : 'not taken yet'].filter(Boolean).join(', ')}
                  trailing={<StatNumber value={best == null ? '–' : `${best}%`} label={best != null ? 'Best' : run ? 'Started' : 'New'} />}
                  onPress={() => router.push(`/practice/exam/${bp.slug}`)}
                />
                ) : (
                  // Published, but nothing runnable yet: shown honestly, not tappable.
                  <ListRow
                    title={bp.name}
                    subtitle={coverage.label}
                    accessibilityLabel={`${bp.name}, ${coverage.label.toLowerCase()}`}
                  />
                )}
              </View>
              )
            })}
          </View>
        )}
      </View>
    </Screen>
  )
}
