import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { View, Text, Pressable } from 'react-native'
import { useLocalSearchParams, router } from 'expo-router'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { ChevronLeftOutlined } from '@lineiconshq/free-icons'
import { useDb } from '../../../hooks/useDb'
import { useFirstDownload } from '../../../hooks/useFirstDownload'
import { subscribe } from '../../../services/queryCache'
import { useRecordSession } from '../../../hooks/useRecordSession'
import { useRecordAttempts } from '../../../hooks/useRecordAttempts'
import { loadAdmissionEstimateSnapshot, type AdmissionEstimateSnapshot } from '../../../hooks/useAdmissionEstimate'
import { estimateDeltaMessage } from '../../../utils/estimateDelta'
import { getExamBlueprint, getQuestionsByCategory, getAllPassages, getTargetCourseClusters, type ExamBlueprint, type BlueprintSection } from '../../../services/examBlueprints'
import {
  buildBlueprintExam, buildStudySprintExam, scoreBlueprintExam, filterCourseNotesByClusters,
  groupReviewBySection, sectionChipState, scaleBlueprintTiming, STUDY_SPRINT_MINUTES,
  type BuiltExam, type ReviewSection, type ScaledBlueprintTiming,
} from '../../../utils/examBuilder'
import { advanceSectionClocks, clampNavIndex } from '../../../utils/sectionClock'
import { createTimingState, onIdxChange, finalizeTiming, type TimingState } from '../../../utils/attemptTiming'
import { buildAttemptRows } from '../../../utils/attemptRows'
import { prefetchSessionImages } from '../../../utils/prefetchQuestionImages'
import { subtestBreakdown, nextFocusSubtest } from '../../../utils/subtestBreakdown'
import { upcatSubtestHref } from '../../../utils/practiceQuickStart'
import { SUBTESTS } from '../../../utils/upcatExam'
import { reviewAnswersLabel } from '../../../components/practice/resultsCopy'
import { groupSectionResults, questionSubtest, isReached } from '../../../utils/examSubmit'
import type { ExamQuestion, RawUpcatQuestion, RawUpcatPassage } from '../../../utils/upcatExam'
import { QuestionCard } from '../../../components/practice/QuestionCard'
import { OptionList } from '../../../components/practice/OptionList'
import { ReviewCard } from '../../../components/practice/ReviewCard'
import { ReportQuestionModal } from '../../../components/practice/ReportQuestionModal'
import { ExamReviewSheet } from '../../../components/practice/ExamReviewSheet'
import { ResultsScoreCard } from '../../../components/practice/ResultsScoreCard'
import { ResultsBreakdown } from '../../../components/practice/ResultsBreakdown'
import { ExamFocusHeader } from '../../../components/practice/ExamFocusHeader'
import { QuestionNavPanel } from '../../../components/practice/QuestionNavPanel'
import { useReviewReveal } from '../../../components/practice/useReviewReveal'
import { RunnerFrame } from '../../../components/practice/runner/RunnerFrame'
import { RunnerActions } from '../../../components/practice/runner/RunnerActions'
import { SectionEndedSheet, type SectionEnded } from '../../../components/practice/runner/SectionEndedSheet'
import { submitQuestionReport } from '../../../services/questionReports'
import { Screen } from '../../../components/ui/Screen'
import { Button } from '../../../components/ui/Button'
import { StatNumber } from '../../../components/ui/StatNumber'
import { SectionHeader } from '../../../components/ui/SectionHeader'
import { Skeleton } from '../../../components/ui/Skeleton'
import { EmptyState } from '../../../components/ui/EmptyState'
import { SessionDownloading } from '../../../components/practice/SessionStates'
import { ErrorState } from '../../../components/ui/ErrorState'
import { FadeIn } from '../../../components/ui/FadeIn'
import { OpenChevron } from '../../../components/ui/OpenChevron'
import { focusRing, type WebPressableState } from '../../../components/ui/a11y'
import { useTheme } from '../../../theme/ThemeContext'
import { success } from '../../../lib/haptics'
import { spacing, radius, iosTextStyle } from '../../../theme/tokens'
import { useBreakpoint } from '../../../hooks/useBreakpoint'
import { goBackOr } from '../../../components/explore/DetailTopBar'
import { usePreventLeave } from '../../../hooks/usePreventLeave'
import { useBeforeUnloadWarning } from '../../../hooks/useBeforeUnloadWarning'
import { useExamRunPersistence } from '../../../hooks/useExamRunPersistence'
import { useReviewMarks } from '../../../hooks/useReviewMarks'
import { confirmAction, dismissDialog } from '../../../utils/confirmAction'
import { runKeyFor, reorderByIds, reconstructBuiltExamFromRun, remapIndexedById, remapIndexes, remapSingleIndex, isRunExpired, timeLeftLabel } from '../../../utils/examRunPersistence'
import { fullMockAllowedNow } from '../../../services/premiumGate'
import { usePremium } from '../../../hooks/usePremium'
import { UpgradeCard, FULL_MOCK_CAP_BODY } from '../../../components/premium/UpgradeCard'
import { lastSeenOrEmpty } from '../../../services/questionHistory'
import { isRunActive, type RunnerEvent } from '../../../utils/runnerReducer'
import { useRunner } from '../../../hooks/useRunner'

/** Where Leave / Back go when there is no history (web reload, deep link). */
const EXAM_HOME = '/practice/exam'

/** A flattened exam question that remembers which section it belongs to. */
interface FlatQuestion { q: ExamQuestion; sectionName: string }


function minutesLabel(minutes: number): { value: string; unit: string } {
  if (minutes < 60) return { value: String(minutes), unit: 'min' }
  return { value: String(Math.round((minutes / 60) * 10) / 10), unit: 'h' }
}

/** Section boundary: the flat index where this runnable section begins, plus its time budget. */
interface SectionBound { name: string; start: number; end: number; timeMinutes: number }

/** scaleBlueprintTiming resolves every runnable section of a section-blocked
 *  blueprint to concrete minutes (a null budget becomes an equal share of the
 *  total), so a section clock is never "0 minutes" here. timing is null only
 *  for the pre-scaling render pass, where the declared time (or 1 minute) is
 *  the fallback. */
function computeBounds(built: BuiltExam, timing: ScaledBlueprintTiming | null): SectionBound[] {
  const bounds: SectionBound[] = []
  let cursor = 0
  for (const bs of built.runnable) {
    const len = bs.questions.length
    const timeMinutes = timing?.sectionMinutes.get(bs.section.id) ?? bs.section.timeMinutes ?? 1
    bounds.push({ name: bs.section.name, start: cursor, end: cursor + len, timeMinutes })
    cursor += len
  }
  return bounds
}

/** A plain back control for the non-exam phases (the exam itself uses Leave). */
function BackButton({ label = 'Back' }: { label?: string }) {
  const { theme: t } = useTheme()
  return (
    <Pressable
      onPress={() => goBackOr(EXAM_HOME)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={(state) => {
        const { pressed, focused } = state as WebPressableState
        return [
          {
            width: 44, height: 44, minWidth: 44, borderRadius: radius.capsule, alignItems: 'center', justifyContent: 'center',
            backgroundColor: pressed ? t.surface2 : 'transparent', marginLeft: -spacing.sm,
          },
          focusRing(t.focusRing, focused),
        ]
      }}
    >
      <Lineicons icon={ChevronLeftOutlined} size={22} color={t.textSecondary} />
    </Pressable>
  )
}

/** A neutral bordered block (notes, cut-off context). Border only — no shadow. */
function Panel({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'warning' }) {
  const { theme: t } = useTheme()
  return (
    <View
      style={{
        backgroundColor: tone === 'warning' ? t.warningSurface : t.surface,
        borderWidth: 1,
        borderColor: tone === 'warning' ? t.warningBorder : t.border,
        borderRadius: radius.group,
        borderCurve: 'continuous',
        padding: spacing.lg,
        gap: spacing.xs,
      }}
    >
      {children}
    </View>
  )
}

// ---------------------------------------------------------------------------
// Wave 3b: Review accordion — collapsed sections, wrong-answers-first
// ---------------------------------------------------------------------------

interface ReviewAccordionProps {
  reviewSections: ReviewSection[]
  questions: FlatQuestion[]
  answers: Record<number, number>
  /** Fix 3: "Review mistakes" is the results screen's primary action — it expands
   *  every section at once instead of making the student open each one by hand. */
  initiallyExpanded?: boolean
}

function ReviewAccordion({ reviewSections, questions, answers, initiallyExpanded }: ReviewAccordionProps) {
  const { theme: t } = useTheme()
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    initiallyExpanded ? Object.fromEntries(reviewSections.map(sec => [sec.sectionName, true])) : {},
  )

  function toggle(name: string) {
    setExpanded(prev => ({ ...prev, [name]: !prev[name] }))
  }

  return (
    <View style={{ gap: spacing.sm }}>
      {reviewSections.map(sec => {
        const isOpen = !!expanded[sec.sectionName]
        const toReview = sec.total - sec.correct
        const reviewLine = toReview === 0 ? 'All correct' : `${toReview} to review`
        return (
          <View
            key={sec.sectionName}
            style={{
              backgroundColor: t.surface, borderWidth: 1, borderColor: t.border,
              borderRadius: radius.group, borderCurve: 'continuous', overflow: 'hidden',
            }}
          >
            <Pressable
              onPress={() => toggle(sec.sectionName)}
              accessibilityRole="button"
              accessibilityLabel={`${sec.sectionName}, ${reviewLine}`}
              aria-expanded={isOpen}
              style={(state) => {
                const { pressed, focused } = state as WebPressableState
                return [
                  {
                    minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.md,
                    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
                    backgroundColor: pressed ? t.surface2 : 'transparent',
                  },
                  focusRing(t.focusRing, focused),
                ]
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={iosTextStyle('headline', t.textPrimary)} maxFontSizeMultiplier={1.6}>{sec.sectionName}</Text>
                <Text style={iosTextStyle('caption', t.textSecondary)} maxFontSizeMultiplier={1.6}>
                  {reviewLine}
                </Text>
              </View>
              <OpenChevron open={isOpen} />
            </Pressable>
            {isOpen ? (
              <FadeIn>
                <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
                  {sec.questionRefs.map(ref => {
                    const fq = questions[ref.flatIndex]
                    if (!fq) return null
                    const q = fq.q
                    return (
                      <ReviewCard
                        key={q.questionId}
                        index={ref.flatIndex + 1}
                        questionText={q.questionText}
                        options={q.options}
                        correctIndex={q.correctIndex}
                        selectedIndex={answers[ref.flatIndex]}
                        explanation={q.explanation}
                        optionExplanations={q.optionExplanations}
                        strategyTip={q.strategyTip}
                        imageUrl={q.imageUrl}
                        imageAlt={q.imageAlt}
                        imageWidth={q.imageWidth}
                        imageHeight={q.imageHeight}
                      />
                    )
                  })}
                </View>
              </FadeIn>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}

export default function BlueprintExam() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const db = useDb()
  const { theme: t } = useTheme()
  const bp = useBreakpoint()
  const expanded = bp === 'expanded'
  const { recordSession } = useRecordSession()
  const { recordAttempts } = useRecordAttempts()
  const { saveRun, loadRun, clearRun } = useExamRunPersistence()

  // The run lifecycle (hooks/useRunner.ts). 'unavailable' is this screen's
  // "no blueprint / no questions yet" page.
  const { run, runRef, send } = useRunner()
  const running = run.status === 'running'
  const submitting = run.status === 'submitting'
  const runActive = isRunActive(run)
  const leaving = running && run.sub === 'leaving'
  const [blueprint, setBlueprint] = useState<ExamBlueprint | null>(null)
  const [built, setBuilt] = useState<BuiltExam | null>(null)
  // 'full' (default, loaded at prestart) or 'sprint' once Study Sprint is started —
  // gates sectionBlocked (Sprint always runs a single fixed 30-min timer, never
  // per-section locks) and which sample rebuilds `built`/`questions` on start.
  const [examMode, setExamMode] = useState<'full' | 'sprint'>('full')
  const [courseClusters, setCourseClusters] = useState<string[]>([])
  const [questions, setQuestions] = useState<FlatQuestion[]>([])
  // Raw question pools + passages from the last load, kept for Study Sprint's
  // on-demand rebuild (buildStudySprintExam samples fewer items per section
  // than the full mock already shown on the prestart card).
  const poolsRef = useRef<Map<string, RawUpcatQuestion[]>>(new Map())
  const passagesRef = useRef<RawUpcatPassage[]>([])
  // P4: when each pool question was last served, read at load, so the full mock
  // built for the prestart and a Study Sprint started from it are unseen-first.
  // (A resumed run is rebuilt from its saved ids and never re-sampled.)
  const seenRef = useRef<Map<string, number>>(new Map())
  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const { marked, toggleMark, resetMarks } = useReviewMarks()
  // Question-report state: which indexes were reported + which index the modal is open for.
  const [reported, setReported] = useState<Record<number, boolean>>({})
  const [reportIdx, setReportIdx] = useState<number | null>(null)
  // Sitting start (ms). Reset when a run actually starts and restored from the saved
  // run on resume, so duration and the attempt key describe the real sitting.
  const [startedAt, setStartedAt] = useState(() => Date.now())
  // Question indexes the student has actually seen (visited or answered). Questions never
  // reached are not written as attempts when a run is submitted early / times out.
  const visitedRef = useRef<Set<number>>(new Set())
  // Post-session Estimated Admission Score delta — UPCAT-only (the estimator
  // is UPCAT-specific); null for every other blueprint slug.
  const [scoreDelta, setScoreDelta] = useState<string | null>(null)
  // Fix 3: "Review mistakes" expands every review section at once.
  const review = useReviewReveal()
  // Fix 1: resume-in-progress-run state.
  const [resumeAvailable, setResumeAvailable] = useState(false)
  // P3 Full Access: the free full mock for this exam is used up (never true with the paywall flag off).
  const [fullMockLocked, setFullMockLocked] = useState(false)
  const startingRef = useRef(false)
  const { unlimited: premiumUnlimited, loading: premiumLoading } = usePremium()
  // The saved run's time already ran out: offer Submit / Discard, never a silent auto-submit.
  const [resumeStale, setResumeStale] = useState(false)
  // Set by "Submit what I answered": the restored run is submitted once the exam phase is up.
  const [submitStale, setSubmitStale] = useState(false)
  const savedRunRef = useRef<Awaited<ReturnType<typeof loadRun>>>(null)

  // Countdown timer. endTime is an absolute timestamp so the clock stays accurate even
  // if the interval drifts. The total timer always runs; per-section timers run when
  // the blueprint is section-blocked.
  const [endTime, setEndTime] = useState<number | null>(null)
  const [remaining, setRemaining] = useState(0)
  // Section lock state: which runnable section the user is currently in (index into bounds),
  // its absolute end timestamp, and remaining seconds. Only used when sectionBlocked.
  const [sectionIdx, setSectionIdx] = useState(0)
  const [sectionEndTime, setSectionEndTime] = useState<number | null>(null)
  const [sectionRemaining, setSectionRemaining] = useState(0)
  // Lowest flat index the user is still allowed to navigate back to (raised as sections expire).
  const [floorIdx, setFloorIdx] = useState(0)
  // Set when a section's clock ran out and moved the student on, until they continue.
  const [sectionEnded, setSectionEnded] = useState<SectionEnded | null>(null)
  // Latest section position/clock, so a confirm dialog opened earlier can tell the
  // section moved on (clock expiry) while it was open instead of acting on stale state.
  const sectionIdxRef = useRef(0)
  const sectionEndRef = useRef<number | null>(null)
  sectionIdxRef.current = sectionIdx
  sectionEndRef.current = sectionEndTime
  const submitRef = useRef<() => void>(() => {})
  // Per-question timing (Task D): starts once the exam actually begins (not
  // during 'prestart' dwell time), then accumulates elapsed ms per flat index
  // as idx changes — revisits (navigating back) add onto the same index's
  // running total rather than overwriting it. Read at submit() via finalizeTiming.
  const timingRef = useRef<TimingState | null>(null)
  useEffect(() => {
    if (runActive && timingRef.current === null) {
      timingRef.current = createTimingState(idx, Date.now())
    }
  }, [runActive, idx])
  useEffect(() => {
    if (timingRef.current) {
      timingRef.current = onIdxChange(timingRef.current, idx, Date.now())
    }
  }, [idx])
  useEffect(() => {
    if (runActive) visitedRef.current.add(idx)
  }, [runActive, idx])

  // Timer scaling (Task 4): when a thin question pool sampled fewer questions than
  // the blueprint declares, scale the total + per-section time budgets down by the
  // same ratio rather than running the full declared clock against a short exam.
  const timing = useMemo(
    () => (blueprint && built ? scaleBlueprintTiming({ ...blueprint, sectionBlocked: blueprint.sectionBlocked && examMode === 'full' }, built) : null),
    [blueprint, built, examMode],
  )
  const bounds = useMemo(() => (built ? computeBounds(built, timing) : []), [built, timing])
  const sectionBlocked = examMode === 'full' && !!blueprint?.sectionBlocked && bounds.length > 0

  // B2: section chip state — recomputed whenever idx, floorIdx, or sectionBlocked changes.
  const sectionChips = useMemo(
    () => sectionChipState(bounds, idx, floorIdx, sectionBlocked),
    [bounds, idx, floorIdx, sectionBlocked],
  )

  const examLoadedRef = useRef(false)

  // A load settles from wherever it was started: the first load, Try again, or a
  // catalog refresh while the empty/error page shows. LOAD is refused mid-run.
  const settle = useCallback((type: RunnerEvent['type']) => { send('LOAD'); send(type) }, [send])

  const loadExam = useCallback(async () => {
    // Two loads can overlap (first load + a catalog refresh). One that lands after a
    // run started (or finished) must not swap the sample under it: checked after each await.
    const busy = () => isRunActive(runRef.current) || runRef.current.status === 'results'
    try {
      const bp = await getExamBlueprint(db, slug)
      if (busy()) return
      if (!bp) { setQuestions([]); setBuilt(null); settle('UNAVAILABLE'); return }
      const cats = Array.from(new Set(bp.sections.map(s => s.skillCategory)))
      const [pools, passages, clusters] = await Promise.all([getQuestionsByCategory(db, cats), getAllPassages(db), getTargetCourseClusters(db)])
      if (busy()) return
      poolsRef.current = pools; passagesRef.current = passages
      const poolIds = Array.from(pools.values()).flat().map(q => q.questionId)
      const seen = await lastSeenOrEmpty(db, 'upcat_questions', poolIds)
      if (busy()) return
      seenRef.current = seen
      const b = buildBlueprintExam(bp, pools, passages, undefined, { seen: seenRef.current })
      const flat: FlatQuestion[] = b.runnable.flatMap(bs => bs.questions.map(q => ({ q, sectionName: bs.section.name })))
      setExamMode('full')
      setBlueprint(bp); setBuilt(b); setQuestions(flat); setCourseClusters(clusters)
      prefetchSessionImages(flat.map(f => f.q)) // fire-and-forget; never blocks session start
      if (flat.length) examLoadedRef.current = true
      settle(flat.length ? 'READY' : 'UNAVAILABLE')
    } catch (err) {
      // Redesign M2: a load failure is its own retryable state, never shown as
      // "no questions yet" (DESIGN.md: a failed query is not an empty list).
      console.warn('[exam/[slug]] load failed:', err)
      settle('LOAD_FAILED')
    }
  }, [db, slug, settle, runRef])

  useEffect(() => { void loadExam() }, [loadExam])

  // Fix 1: once the exam is loaded (prestart), check for a saved in-progress
  // run for this blueprint so the prestart screen can offer "Resume".
  useEffect(() => {
    if (run.status !== 'prestart' || !slug) return
    let cancelled = false
    void loadRun(runKeyFor('exam', slug)).then(run => {
      if (cancelled) return
      if (run && run.questionIds.length > 0) {
        savedRunRef.current = run
        setResumeStale(isRunExpired(run, Date.now()))
        setResumeAvailable(true)
      }
    })
    return () => { cancelled = true }
  }, [run.status, slug, loadRun])

  // P3 Full Access: a free student gets one full mock per exam. Study Sprint and
  // resuming a started run are never gated. Re-checked whenever the premium
  // state changes: Full Access arriving unlocks it, and the fail-open answer
  // given while that state was still loading is replaced once it has loaded.
  useEffect(() => {
    if (run.status !== 'prestart' || !slug) return
    let cancelled = false
    void fullMockAllowedNow(db, slug, runKeyFor('exam', slug)).then(ok => { if (!cancelled) setFullMockLocked(!ok) })
    return () => { cancelled = true }
  }, [run.status, slug, db, premiumUnlimited, premiumLoading])

  // Fix 1: persist answers/position/timers on every change while the run is
  // in progress — cleared on submit (see submitRun()). Best-effort: a save
  // failure must never interrupt the exam.
  // Review finding #2: only while running — never once submit has started, so a
  // state change during submit's awaits cannot re-insert the row right after
  // clearRun() fired, resurrecting a finished run as in-progress.
  useEffect(() => {
    if (!running || !slug || questions.length === 0) return
    void saveRun({
      runKey: runKeyFor('exam', slug),
      kind: 'exam',
      slug,
      mode: examMode,
      questionIds: questions.map(fq => fq.q.questionId),
      sectionNames: questions.map(fq => fq.sectionName),
      answers,
      marked: [...marked],
      idx,
      sectionIdx,
      floorIdx,
      endTime,
      sectionEndTime,
      startedAt,
    }).catch(err => console.warn('[exam/[slug]] saveRun failed:', err))
  }, [running, slug, examMode, questions, answers, marked, idx, sectionIdx, floorIdx, endTime, sectionEndTime, startedAt, saveRun])

  // Fix 1: leave-confirmation — guards the back gesture, the Android hardware
  // back button, and the explicit ‹ button (all the same "remove this screen"
  // action) behind a confirmation while a run is in progress. If the timer
  // submitted while the dialog was open, CONFIRM_LEAVE is refused and nothing
  // guards leaving any more: just go.
  const confirmLeave = () => {
    confirmAction(
      examMode === 'sprint' ? 'Leave this Study Sprint?' : 'Leave the mock exam?',
      'Your answers are saved, but the clock keeps running.',
      'Leave',
      () => { if (!send('CONFIRM_LEAVE')) goBackOr(EXAM_HOME) },
      { cancelLabel: 'Stay', destructive: true },
    )
  }
  usePreventLeave(running && !leaving, confirmLeave)
  useEffect(() => {
    if (leaving) goBackOr(EXAM_HOME)
  }, [leaving])
  // After a web reload or deep link there is no back entry, so router.back() never
  // reaches the guard above: ask here.
  const leave = () => { if (running && !router.canGoBack()) confirmLeave(); else goBackOr(EXAM_HOME) }
  // Review finding #3: web-only tab-close warning + immediate persist flush.
  useBeforeUnloadWarning(runActive)

  /** Fix 1: rebuild the exact previously-sampled question set from the saved
   *  run's question ids (re-fetching the current pool + passages, already
   *  loaded by loadExam), then jump straight into 'exam' with the saved
   *  answers/position/timers restored. Absolute timestamps mean the existing
   *  countdown effects below chain/fast-forward any section clock that expired
   *  while the app was closed. A run whose TOTAL time already ran out never gets
   *  here through "Resume": the prestart screen offers Submit / Discard instead
   *  (see submitStaleRun / discardStaleRun). */
  function restoreRun(): boolean {
    const run = savedRunRef.current
    if (!blueprint || !run) return false
    const allRaw = Array.from(poolsRef.current.values()).flat()
    const orderedRaw = reorderByIds<RawUpcatQuestion, 'questionId'>(allRaw, run.questionIds, 'questionId')
    const passageById = new Map(passagesRef.current.map(p => [p.setId, p.passageText]))
    const sectionByQuestionId = new Map(run.questionIds.map((id, i) => [id, run.sectionNames[i] ?? '']))
    const ordered: FlatQuestion[] = orderedRaw.map(q => ({
      q: { ...q, passageText: q.setId ? (passageById.get(q.setId) ?? null) : null },
      sectionName: sectionByQuestionId.get(q.questionId) ?? '',
    }))
    const rebuilt = reconstructBuiltExamFromRun<BlueprintSection, ExamQuestion>(blueprint.sections, ordered)
    // Section-locked runs keep only the sections the blueprint still has, so the flat
    // list and the section bounds line up. Other runs have no bounds: nothing is dropped.
    const sectionLocked = run.mode !== 'sprint' && blueprint.sectionBlocked
    const flat: FlatQuestion[] = sectionLocked
      ? rebuilt.runnable.flatMap(bs => bs.questions.map(q => ({ q, sectionName: bs.section.name })))
      : ordered
    if (flat.length === 0) {
      // Nothing left to resume (e.g. every sampled question was unpublished since).
      void clearRun(run.runKey)
      setResumeAvailable(false)
      setResumeStale(false)
      return false
    }
    setBuilt(rebuilt)
    setExamMode(run.mode === 'sprint' ? 'sprint' : 'full')
    setQuestions(flat)
    // Review finding #1: reorderByIds compacts away vanished questions, so
    // answers/idx/floorIdx saved against the ORIGINAL id order must be
    // remapped through the surviving order — not applied at their old
    // positions, which would land on the wrong question.
    const newIds = flat.map(fq => fq.q.questionId)
    setAnswers(remapIndexedById(run.questionIds, newIds, run.answers))
    resetMarks(remapIndexes(run.questionIds, newIds, run.marked ?? []))
    let restoredIdx = remapSingleIndex(run.questionIds, newIds, run.idx)
    let restoredFloor = remapSingleIndex(run.questionIds, newIds, run.floorIdx)
    let restoredSection = run.sectionIdx
    if (sectionLocked) {
      // A shorter rebuilt exam can have fewer sections than the saved one. An index past
      // the end would leave no section ceiling (free navigation), silently lifting the
      // lock, so pin the section into range and the position inside that section.
      const rb = computeBounds(rebuilt, null)
      if (rb.length > 0) {
        // By name first: a dropped earlier section shifts every later index.
        const named = rb.findIndex(b => b.name === run.sectionNames[run.floorIdx])
        restoredSection = named >= 0 ? named : Math.max(0, Math.min(run.sectionIdx, rb.length - 1))
        const cur = rb[restoredSection]!
        restoredFloor = Math.max(cur.start, Math.min(restoredFloor, cur.end - 1))
        restoredIdx = Math.max(restoredFloor, Math.min(restoredIdx, cur.end - 1))
      }
    }
    setIdx(restoredIdx)
    setFloorIdx(restoredFloor)
    setSectionIdx(restoredSection)
    setEndTime(run.endTime)
    setSectionEndTime(run.sectionEndTime)
    setStartedAt(run.startedAt)
    // Reached = answered, or visited up to the saved position (the saved run does not
    // record which later questions were jumped over, so the position is the best bound).
    const reached = new Set<number>(Object.keys(remapIndexedById(run.questionIds, newIds, run.answers)).map(Number))
    for (let i = 0; i <= restoredIdx; i++) reached.add(i)
    visitedRef.current = reached
    send('START')
    return true
  }

  function resumeExam() {
    // The clock can run out while this page is open: offer Submit / Discard then.
    if (savedRunRef.current && isRunExpired(savedRunRef.current, Date.now())) { setResumeStale(true); return }
    restoreRun()
  }

  /** "Submit what I answered": verify free-mock cap (if full mock), restore the expired run, then submit it. */
  async function submitStaleRun() {
    const run = savedRunRef.current
    if (!run) return
    if (run.mode !== 'sprint' && slug) {
      const ok = await fullMockAllowedNow(db, slug, runKeyFor('exam', slug))
      if (!ok) {
        setFullMockLocked(true)
        return
      }
    }
    if (restoreRun()) setSubmitStale(true)
  }

  function discardStaleRun() {
    const run = savedRunRef.current
    if (run) void clearRun(run.runKey)
    savedRunRef.current = null
    setResumeAvailable(false)
    setResumeStale(false)
  }

  // Opened before the exam had downloaded: loads again when it arrives.
  const download = useFirstDownload(run.status === 'unavailable', () => { void loadExam() })
  // A refreshed practice cache is also a good moment to retry a failed load. Never mid-exam.
  useEffect(() => {
    const unsub = subscribe('practice:', () => { if (!examLoadedRef.current) void loadExam() })
    return unsub
  }, [loadExam])

  const visibleNotes = useMemo(
    () => blueprint ? filterCourseNotesByClusters(blueprint.courseNotes, courseClusters) : [],
    [blueprint, courseClusters],
  )

  // --- Start the exam: arm the total timer (and the first section timer if blocked).
  //     'full' reuses the sample already built at load (scaled timing per `timing`).
  //     'sprint' rebuilds a smaller, 30-min-fixed sample from the same raw pools and
  //     never section-locks (examMode gates `sectionBlocked` above). ---
  async function startExam(mode: 'full' | 'sprint') {
    if (!blueprint || startingRef.current) return
    if (mode === 'full') {
      if (fullMockLocked) return
      // Ask again at the tap: on a direct page load the check above may not be in yet.
      startingRef.current = true
      const ok = await fullMockAllowedNow(db, slug, runKeyFor('exam', slug)).finally(() => { startingRef.current = false })
      if (runRef.current.status !== 'prestart') return
      if (!ok) { setFullMockLocked(true); return }
    }
    setExamMode(mode)
    const now = Date.now()
    setStartedAt(now)
    visitedRef.current = new Set()

    if (mode === 'sprint') {
      const sprintBuilt = buildStudySprintExam(blueprint, poolsRef.current, passagesRef.current, STUDY_SPRINT_MINUTES, { seen: seenRef.current })
      const flat: FlatQuestion[] = sprintBuilt.runnable.flatMap(bs => bs.questions.map(q => ({ q, sectionName: bs.section.name })))
      setBuilt(sprintBuilt); setQuestions(flat)
      prefetchSessionImages(flat.map(f => f.q)) // fire-and-forget; never blocks session start
      setIdx(0); setFloorIdx(0)
      setEndTime(now + STUDY_SPRINT_MINUTES * 60_000)
      send('START')
      return
    }

    const totalMinutes = timing?.totalMinutes ?? blueprint.totalTimeMinutes
    setEndTime(now + totalMinutes * 60_000)
    if (blueprint.sectionBlocked && bounds.length > 0) {
      const first = bounds[0]!
      setSectionIdx(0)
      setIdx(first.start)
      setFloorIdx(first.start)
      setSectionEndTime(now + first.timeMinutes * 60_000)
    }
    send('START')
  }

  /** One saved run per exam: starting a fresh attempt replaces it, so ask first. */
  function requestStart(mode: 'full' | 'sprint') {
    const savedMode = savedRunRef.current?.mode === 'sprint' ? 'sprint' : 'full'
    if (!resumeAvailable) { void startExam(mode); return }
    confirmAction(
      mode === 'sprint' ? 'Start a Study Sprint?' : 'Start a new Full Mock?',
      `Your saved ${savedMode === 'sprint' ? 'Study Sprint' : 'Full Mock'} will be replaced and its answers lost.`,
      'Start',
      () => void startExam(mode),
      { destructive: true },
    )
  }

  async function submit() {
    // Refused unless running: the double-submit guard (timer + tap), and inputs
    // disable at once (Review finding #2).
    if (!send('SUBMIT')) return
    try {
      await submitRun()
      send('SUBMITTED')
      success()
    } catch (err) {
      // A throw before results must not strand the student behind a dead guard:
      // back to answering, where they can submit again.
      console.warn('[exam/[slug]] submit failed:', err)
      send('SUBMIT_FAILED')
    }
  }

  async function submitRun() {
    // Post-session delta — UPCAT only. Snapshot before this session's
    // attempts are written; best-effort, must never block reaching results.
    const isUpcat = slug === 'upcat'
    let beforeEstimate: AdmissionEstimateSnapshot | null = null
    if (isUpcat) {
      try {
        beforeEstimate = await loadAdmissionEstimateSnapshot(db)
      } catch (err) {
        console.warn('[exam/[slug]] pre-session estimate snapshot failed:', err)
      }
    }

    if (blueprint) {
      // Group raw correct/total by section for the session rows. Each row is
      // persisted under the section's CANONICAL subtest (the question's own),
      // not the display name — 'Language Proficiency (English & Filipino)'
      // matched no readiness/estimator label.
      const sectionResults = groupSectionResults(questions, answers, visitedRef.current)

      // Task D: per-question attempt rows, written before recordSession so
      // they're committed before recordSession's fire-and-forget backup push.
      const elapsedByIdx = timingRef.current ? finalizeTiming(timingRef.current, Date.now()) : {}
      const rows = buildAttemptRows({
        sessionKey: startedAt,
        sourceTable: 'upcat_questions',
        listingSlug: slug,
        questions: questions.map(fq => ({
          questionId: fq.q.questionId,
          correctIndex: fq.q.correctIndex,
          subtest: questionSubtest(fq),
          topic: fq.q.topic ?? null,
        })),
        answers,
        elapsedByIdx,
        reached: visitedRef.current,
      })

      // Fix 1: the run is finished — clear the saved in-progress state so the
      // prestart screen stops offering "Resume" for a completed attempt. Only
      // once everything above (the part that can throw) worked: a failed submit
      // keeps the saved run. (blueprint is always set while a run is up.)
      if (slug) {
        try {
          await clearRun(runKeyFor('exam', slug))
        } catch (err) {
          console.warn('[exam/[slug]] clearRun failed:', err)
        }
      }

      // Finding #2: telemetry is best-effort — it must never gate the results
      // screen. The run is already 'submitting'; if this insert rejects
      // (disk full, storage quota, etc.) the student must still reach
      // results, not get stranded behind the double-submit guard.
      try {
        await recordAttempts(rows)
      } catch (err) {
        console.warn('[exam/[slug]] recordAttempts failed:', err)
      }

      // Every section row of this sitting shares attemptKey so Progress/Best
      // group them as one attempt; a Study Sprint is a different kind so it is
      // never mistaken for a full mock.
      // Await (best-effort) so tapping "Retake exam" immediately sees the
      // committed mock row when checking free limits.
      await Promise.allSettled(
        sectionResults.map(sec =>
          recordSession({
            listingSlug: slug,
            topicId: '',
            deckId: '',
            score: sec.correct,
            total: sec.total,
            startTime: startedAt,
            subtest: sec.subtest,
            kind: examMode === 'sprint' ? 'sprint' : 'mock',
            attemptKey: startedAt,
          }).catch(err => console.warn('[exam/[slug]] recordSession failed:', err)),
        ),
      )
    }

    if (isUpcat) {
      try {
        const afterEstimate = await loadAdmissionEstimateSnapshot(db)
        setScoreDelta(estimateDeltaMessage(beforeEstimate, afterEstimate))
      } catch (err) {
        console.warn('[exam/[slug]] post-session estimate snapshot failed:', err)
      }
    }
  }
  submitRef.current = submit  // keep the timer's auto-submit pointed at the latest closure

  // A clock running out submits ONCE (total or last section), and "Submit what I
  // answered" counts as that submit. If it fails, the clocks do not retry; the
  // student retries from the review sheet.
  const timerSubmittedRef = useRef(false)
  // "Submit what I answered" on an expired run: submit once the restored run is up.
  // Declared BEFORE the countdown effects so the run is already submitting when they run.
  useEffect(() => {
    if (!running || !submitStale) return
    setSubmitStale(false)
    timerSubmittedRef.current = true
    void submitRef.current()
  }, [running, submitStale])

  // --- Total countdown tick: auto-submits at zero. ---
  useEffect(() => {
    if (!running || endTime == null) return
    const tick = () => {
      if (runRef.current.status !== 'running') return
      const rem = Math.max(0, Math.round((endTime - Date.now()) / 1000))
      setRemaining(rem)
      if (rem <= 0 && !timerSubmittedRef.current) {
        timerSubmittedRef.current = true
        submitRef.current()
      }
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [running, endTime, runRef])

  // --- Per-section countdown tick (section-blocked exams only). On expiry, lock the
  //     current section and advance into the next; expiry of the last section submits. ---
  useEffect(() => {
    if (!running || !sectionBlocked || sectionEndTime == null) return
    const tick = () => {
      if (runRef.current.status !== 'running') return
      const now = Date.now()
      setSectionRemaining(Math.max(0, Math.round((sectionEndTime - now) / 1000)))
      // Chain from the previous end and fast-forward through every section that already
      // expired (e.g. the app was closed): see utils/sectionClock.ts.
      const state = advanceSectionClocks({ sectionIdx, sectionEndTime, now, minutes: bounds.map(b => b.timeMinutes) })
      if (state.finished) {
        if (!timerSubmittedRef.current) {
          timerSubmittedRef.current = true
          submitRef.current()
        }
        return
      }
      if (state.sectionIdx !== sectionIdx) {
        const nb = bounds[state.sectionIdx]!
        const ended = bounds.slice(sectionIdx, state.sectionIdx).map(b => b.name)
        // Say so (never a silent jump), in place of whatever sheet was open.
        send('CLOSE_REVIEW')
        setReportIdx(null)
        dismissDialog()
        setSectionEnded(prev => ({
          ended: [...(prev?.ended ?? []), ...ended],
          next: { name: nb.name, questions: nb.end - nb.start, minutes: Math.max(1, Math.round((state.sectionEndTime - now) / 60_000)) },
        }))
        setSectionIdx(state.sectionIdx)
        setIdx(nb.start)
        setFloorIdx(nb.start)
        setSectionEndTime(state.sectionEndTime)
        setSectionRemaining(Math.max(0, Math.round((state.sectionEndTime - now) / 1000)))
      }
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [running, sectionBlocked, sectionEndTime, sectionIdx, bounds, runRef, send])

  // ── Redesign M2: render ───────────────────────────────────────────────────
  // Every phase keeps one primary (maroon) action. The exam phase is a focus
  // mode: one slim header, the question in a reading column no wider than 720,
  // a fixed options zone, a fixed footer, and — on expanded widths only — the
  // question navigator as a side panel.

  if (run.status === 'loading' || (run.status === 'unavailable' && download === 'checking')) {
    return (
      <Screen header={<View style={{ paddingTop: spacing.sm }}><BackButton /></View>}>
        <View accessible accessibilityLabel="Loading mock exam" aria-busy style={{ gap: spacing.md, paddingTop: spacing.md }}>
          <Skeleton width="60%" height={32} />
          <View style={{ flexDirection: 'row', gap: spacing.xxl }}>
            <Skeleton width={72} height={40} />
            <Skeleton width={72} height={40} />
          </View>
          <Skeleton height={56} radius={radius.group} />
          <Skeleton height={56} radius={radius.group} />
          <Skeleton height={56} radius={radius.group} />
        </View>
      </Screen>
    )
  }

  if (run.status === 'error') {
    return (
      <Screen header={<View style={{ paddingTop: spacing.sm }}><BackButton /></View>}>
        <ErrorState
          title="Couldn't load this mock exam"
          body="Check your connection, then try again. Any exam you started is still saved."
          onRetry={() => { send('LOAD'); void loadExam() }}
        />
      </Screen>
    )
  }

  if (run.status === 'unavailable' && download === 'downloading') return <SessionDownloading fallbackHref={EXAM_HOME} actionLabel="Back to mock exams" />

  if (run.status === 'unavailable') {
    return (
      <Screen header={<View style={{ paddingTop: spacing.sm }}><BackButton /></View>}>
        <EmptyState
          title="This mock isn't ready yet"
          body={`${blueprint?.name ?? 'This mock exam'}'s questions are still being written. Check back soon, or practise a subject in the meantime.`}
          actionLabel="Back to mock exams"
          onAction={() => goBackOr(EXAM_HOME)}
        />
      </Screen>
    )
  }

  if (run.status === 'prestart' && blueprint && built) {
    const declared = minutesLabel(blueprint.totalTimeMinutes)
    const scaledMinutes = timing?.totalMinutes ?? blueprint.totalTimeMinutes
    const scaled = minutesLabel(scaledMinutes)
    // Only a genuinely thinner exam is "matched to the items available now"; section
    // minutes that merely differ from the blueprint total are not that.
    const declaredItems = built.runnable.reduce((n, bs) => n + bs.section.itemCount, 0) + built.comingSoon.reduce((n, sct) => n + sct.itemCount, 0)
    const isScaled = built.totalQuestions < declaredItems && scaledMinutes !== blueprint.totalTimeMinutes
    const noItems = built.totalQuestions === 0
    return (
      <Screen header={<View style={{ paddingTop: spacing.sm }}><BackButton /></View>}>
        <View style={{ gap: spacing.xxl, paddingTop: spacing.xs }}>
          <View style={{ gap: spacing.lg }}>
            <Text accessibilityRole="header" style={iosTextStyle('title1', t.textPrimary)} maxFontSizeMultiplier={1.4}>
              {blueprint.name}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xxxl }}>
              {/* What will really run: the built question count and the actual timer,
                  not the declared blueprint figures (a short pool builds fewer items). */}
              <StatNumber value={built.totalQuestions} label="Items" />
              <StatNumber value={scaled.value} unit={scaled.unit} label="Time" />
            </View>
            {isScaled ? (
              <Text style={iosTextStyle('footnote', t.textSecondary)} maxFontSizeMultiplier={1.6}>
                The full {blueprint.acronym || blueprint.name} runs {declared.value} {declared.unit}. Today&apos;s Full Mock timer is {scaled.value} {scaled.unit}, matched to the items available now.
              </Text>
            ) : null}
          </View>

          {blueprint.mechanicsNote ? (
            <Panel>
              <Text style={iosTextStyle('body', t.textSecondary)} maxFontSizeMultiplier={1.6}>{blueprint.mechanicsNote}</Text>
            </Panel>
          ) : null}

          {blueprint.hasGuessingPenalty ? (
            <Panel tone="warning">
              <Text style={iosTextStyle('headline', t.warningStrong)} maxFontSizeMultiplier={1.6}>Guessing penalty</Text>
              <Text style={iosTextStyle('footnote', t.textPrimary)} maxFontSizeMultiplier={1.6}>
                Wrong answers deduct {blueprint.guessingPenalty}; blanks are 0. Answer when you are reasonably sure.
              </Text>
            </Panel>
          ) : null}

          <View>
            <SectionHeader title="Structure" />
            <View style={{ backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, borderRadius: radius.group, borderCurve: 'continuous', paddingHorizontal: spacing.lg }}>
              {[...blueprint.sections].sort((a, b) => a.displayOrder - b.displayOrder).map((sec, i) => {
                const builtSec = built.runnable.find(b => b.section.id === sec.id)
                const live = !!builtSec
                const secMinutes = timing?.sectionMinutes.get(sec.id) ?? sec.timeMinutes
                return (
                  <View
                    key={sec.id}
                    style={{
                      minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md,
                      paddingVertical: spacing.md, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: t.divider,
                    }}
                  >
                    <Text style={[iosTextStyle('body', live ? t.textPrimary : t.textSecondary), { flexShrink: 1 }]} maxFontSizeMultiplier={1.6}>{sec.name}</Text>
                    <Text style={[iosTextStyle('footnote', t.textSecondary), { fontVariant: ['tabular-nums'] }]} maxFontSizeMultiplier={1.6}>
                      {builtSec ? `${builtSec.questions.length} items${blueprint.sectionBlocked && secMinutes ? ` · ${secMinutes} min` : ''}` : 'Not available yet'}
                    </Text>
                  </View>
                )
              })}
            </View>
          </View>

          {visibleNotes.length ? (
            <View>
              <SectionHeader
                title={courseClusters.length > 0 && visibleNotes.length < blueprint.courseNotes.length ? 'Cut-offs for your courses' : 'Course cut-offs'}
                subtitle="Historical figures for context, not a prediction"
              />
              <View style={{ gap: spacing.sm }}>
                {visibleNotes.map((cn, i) => (
                  <Panel key={`${cn.courseCluster}-${i}`}>
                    <Text style={iosTextStyle('headline', t.textPrimary)} maxFontSizeMultiplier={1.6}>{cn.courseCluster}</Text>
                    <Text style={iosTextStyle('footnote', t.textSecondary)} maxFontSizeMultiplier={1.6}>{cn.note}</Text>
                  </Panel>
                ))}
              </View>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            {resumeAvailable && resumeStale ? (
              <>
                <Panel tone="warning">
                  <Text style={iosTextStyle('headline', t.warningStrong)} maxFontSizeMultiplier={1.6}>Your last attempt ran out of time</Text>
                  <Text style={iosTextStyle('footnote', t.textPrimary)} maxFontSizeMultiplier={1.6}>
                    You can submit the answers you gave (questions you never reached are not counted), or discard that attempt.
                  </Text>
                </Panel>
                <Button label="Submit what I answered" onPress={submitStaleRun} fullWidth size="lg" />
                <Button label="Discard" variant="secondary" fullWidth onPress={discardStaleRun} />
              </>
            ) : null}
            {resumeAvailable && !resumeStale ? (
              <>
                <Text style={iosTextStyle('footnote', t.textSecondary)} maxFontSizeMultiplier={1.6}>
                  {`Your saved ${savedRunRef.current?.mode === 'sprint' ? 'Study Sprint' : 'mock'} kept its clock running: ${timeLeftLabel(savedRunRef.current ?? { endTime: null }, Date.now())}.`}
                </Text>
                <Button label="Resume where you left off" onPress={resumeExam} fullWidth size="lg" />
              </>
            ) : null}
            {fullMockLocked ? (
              <UpgradeCard title="One free full mock per exam" body={FULL_MOCK_CAP_BODY} source="full_mock_cap" />
            ) : (
              <Button
                label="Full Mock"
                variant={resumeAvailable ? 'secondary' : 'primary'}
                size={resumeAvailable ? 'md' : 'lg'}
                fullWidth
                disabled={noItems}
                onPress={() => requestStart('full')}
                accessibilityHint={resumeAvailable ? 'Starts a new attempt instead of resuming' : undefined}
              />
            )}
            <Button
              label={`Study Sprint · ${STUDY_SPRINT_MINUTES} min`}
              variant="secondary"
              fullWidth
              disabled={noItems}
              onPress={() => requestStart('sprint')}
            />
          </View>
        </View>
      </Screen>
    )
  }

  if (run.status === 'results' && blueprint) {
    const correct = questions.reduce((n, fq, i) => n + (answers[i] === fq.q.correctIndex ? 1 : 0), 0)
    const wrong = questions.reduce((n, fq, i) => n + (answers[i] !== undefined && answers[i] !== fq.q.correctIndex ? 1 : 0), 0)
    // Only the questions the student reached count, the same set the saved sessions use.
    const total = questions.reduce((n, _fq, i) => n + (isReached(i, answers, visitedRef.current) ? 1 : 0), 0)
    const unreached = questions.length - total
    const score = scoreBlueprintExam(total, correct, wrong, blueprint.hasGuessingPenalty, blueprint.guessingPenalty)
    const pct = total ? Math.round((correct / total) * 100) : 0

    // Per-subtest raw breakdown (neutral; see ResultsBreakdown).
    const rows = subtestBreakdown(questions, answers, visitedRef.current)
    // The tinted drill: only a UPCAT subtest has a drill of its own to open.
    const focusName = nextFocusSubtest(rows)
    const drillSubtest = slug === 'upcat' && focusName && (SUBTESTS as readonly string[]).includes(focusName) ? focusName : null

    // Wave 3b: grouped review sections with wrong-first ordering
    const correctIndexes = questions.map(fq => fq.q.correctIndex)
    const reviewSections = groupReviewBySection(questions, answers, correctIndexes)

    return (
      <Screen scrollRef={review.scrollRef}>
        <View style={{ gap: spacing.xxl, paddingTop: spacing.lg }}>
          {/* Peak-end moment: warm, short, then the facts. Never a verdict. */}
          <View style={{ gap: spacing.xs }}>
            <Text accessibilityRole="header" style={iosTextStyle('title1', t.textPrimary)} maxFontSizeMultiplier={1.4}>
              Mock complete.
            </Text>
            <Text style={iosTextStyle('body', t.textSecondary)} maxFontSizeMultiplier={1.6}>
              Here is how {blueprint.name} went. Every mock shows you what to practise next.
            </Text>
          </View>

          {/* Fix 3: one neutral card regardless of score — no pass/fail colouring,
              no percentile, no cut-off verdict. */}
          <View style={{ gap: spacing.sm }}>
            <ResultsScoreCard
              pct={pct}
              correct={correct}
              total={total}
              wrong={wrong}
              skipped={Math.max(0, total - correct - wrong)}
              headline={scoreDelta}
            />
            {blueprint.hasGuessingPenalty ? (
              <Text style={[iosTextStyle('footnote', t.textSecondary), { textAlign: 'center' }]} maxFontSizeMultiplier={1.6}>
                Penalty-adjusted: {Math.round(score.adjusted * 100) / 100}
              </Text>
            ) : null}
          </View>

          <ResultsBreakdown rows={rows} />
          {unreached > 0 ? (
            <Text style={iosTextStyle('caption', t.textSecondary)} maxFontSizeMultiplier={1.6}>
              Questions you never reached are not counted.
            </Text>
          ) : null}

          {visibleNotes.length > 0 ? (
            <View>
              <SectionHeader title="Course cut-off context" subtitle="Historical figures for context, not a prediction" />
              <View style={{ gap: spacing.sm }}>
                {visibleNotes.map((cn, i) => (
                  <Panel key={`note-${cn.courseCluster}-${i}`}>
                    <Text style={iosTextStyle('headline', t.textPrimary)} maxFontSizeMultiplier={1.6}>{cn.courseCluster}</Text>
                    <Text style={iosTextStyle('footnote', t.textSecondary)} maxFontSizeMultiplier={1.6}>{cn.note}</Text>
                  </Panel>
                ))}
              </View>
            </View>
          ) : null}

          {/* Wave 3b: Review grouped by section, collapsed accordion, wrong-answers-first */}
          <View onLayout={review.onReviewLayout}>
            <SectionHeader title="Review" subtitle="Mistakes first, with explanations" />
            <ReviewAccordion
              key={review.revealed ? 'expanded' : 'collapsed'}
              reviewSections={reviewSections}
              questions={questions}
              answers={answers}
              initiallyExpanded={review.revealed}
            />
          </View>

          {blueprint.scoringNote ? (
            <Text style={iosTextStyle('caption', t.textSecondary)} maxFontSizeMultiplier={1.6}>{blueprint.scoringNote}</Text>
          ) : null}

          {/* Fix 3 + P4: one primary "Review N answers", then a tinted drill of the
              skill to focus on next (a UPCAT subtest), else a tinted retake. */}
          <View style={{ gap: spacing.sm }}>
            <Button label={reviewAnswersLabel(total - correct)} onPress={review.reveal} fullWidth size="lg" />
            {drillSubtest ? (
              <Button label={`Drill ${drillSubtest}`} variant="tinted" fullWidth onPress={() => router.push(upcatSubtestHref(drillSubtest) as never)} />
            ) : null}
            <Button label="Retake exam" variant={drillSubtest ? 'ghost' : 'tinted'} fullWidth onPress={() => router.replace(`/practice/exam/${slug}`)} />
            <Button label="Back to mock exams" variant="ghost" fullWidth onPress={() => router.replace('/practice/exam')} />
          </View>
        </View>
      </Screen>
    )
  }

  // --- exam phase ---
  const fq = questions[idx]
  if (!fq) {
    return (
      <Screen>
        <View accessible accessibilityLabel="Loading question" aria-busy style={{ gap: spacing.md, paddingTop: spacing.xxl }}>
          <Skeleton height={28} />
          <Skeleton width="70%" height={28} />
        </View>
      </Screen>
    )
  }
  const q = fq.q
  const sel = answers[idx]
  const answeredIdxs = new Set(Object.keys(answers).map(Number))
  const isLast = idx === questions.length - 1
  const canGoBack = idx > floorIdx
  // Section lock (section-blocked blueprints): navigation stays inside the current
  // section [floorIdx, sectionEnd). Free-navigation blueprints have no ceiling.
  const sectionEnd = sectionBlocked ? bounds[sectionIdx]?.end : undefined
  const lastInSection = sectionEnd !== undefined && idx === sectionEnd - 1 && !isLast
  const jump = (i: number) => { if (!submitting && i >= floorIdx && (sectionEnd === undefined || i < sectionEnd)) setIdx(i) }
  const jumpSection = (start: number) => { if (!submitting) setIdx(clampNavIndex(start, floorIdx, sectionEnd)) }
  // Never past the last question, even for a second tap that lands before the re-render.
  const stepForward = () => setIdx(i => clampNavIndex(i + 1, floorIdx, sectionEnd ?? questions.length))
  /** Finish the current section early: confirm, lock it, start the next section's clock. */
  const finishSection = () => {
    const next = sectionIdx + 1
    const cur = bounds[sectionIdx]
    const nb = bounds[next]
    if (!cur || !nb || submitting) return
    let unanswered = 0
    for (let i = cur.start; i < cur.end; i++) if (answers[i] === undefined) unanswered++
    const note = unanswered > 0 ? `You have ${unanswered} unanswered question${unanswered === 1 ? '' : 's'} in this section. ` : ''
    confirmAction(
      'Finish this section?',
      `${note}You can’t come back to ${cur.name} once you continue.`,
      'Finish section',
      () => {
        // The dialog can sit open while the section clock runs out and the tick moves the
        // student on (or the exam auto-submits). Act only if nothing moved meanwhile.
        if (runRef.current.status !== 'running' || sectionIdxRef.current !== sectionIdx) return
        const now = Date.now()
        const clock = nb.timeMinutes * 60_000
        // Finishing early starts the next clock now, but never later than the chain
        // (this section's end + the next clock), the time it would have had anyway.
        const chained = (sectionEndRef.current ?? now) + clock
        sectionIdxRef.current = next
        setSectionIdx(next)
        setIdx(nb.start)
        setFloorIdx(nb.start)
        setSectionEndTime(Math.min(now + clock, chained))
      },
      { cancelLabel: 'Keep working', destructive: unanswered > 0 },
    )
  }
  const subjectTag = [q.mainSubject || fq.sectionName, q.topic].filter(Boolean).join(' · ')
  const options = (
    <OptionList
      options={q.options}
      selectedIndex={sel}
      disabled={submitting}
      onSelect={oi => { if (!submitting) setAnswers(a => ({ ...a, [idx]: oi })) }}
    />
  )

  // iOS redesign P4: the shared full-screen frame (glass top bar with the
  // timer capsules and the flag, glass bottom bar). Exam safety is unchanged:
  // the last question opens the review sheet (never submits), a section-locked
  // exam finishes its section explicitly, and Previous never crosses floorIdx.
  return (
    <RunnerFrame
      pageKey={idx}
      columnTestID="exam-reading-column"
      header={
        <ExamFocusHeader
          title={sectionBlocked ? fq.sectionName : (blueprint?.acronym || blueprint?.name || 'Mock Exam')}
          position={idx + 1}
          total={questions.length}
          answered={answeredIdxs.size}
          remaining={remaining}
          sectionRemaining={sectionBlocked ? sectionRemaining : null}
          onLeave={leave}
          leaveLabel={examMode === 'sprint' ? 'Leave sprint' : 'Leave exam'}
          onMark={() => { if (!submitting) toggleMark(idx) }}
          marked={marked.has(idx)}
        />
      }
      question={
        <QuestionCard
          questionText={q.questionText}
          passageText={q.passageText}
          subjectTag={subjectTag || undefined}
          imageUrl={q.imageUrl}
          imageAlt={q.imageAlt}
          imageWidth={q.imageWidth}
          imageHeight={q.imageHeight}
          reported={!!reported[idx]}
          onReport={() => setReportIdx(idx)}
        />
      }
      options={options}
      actions={
        <RunnerActions
          isLast={isLast}
          canGoBack={canGoBack}
          answered={sel !== undefined}
          submitting={submitting}
          onBack={() => setIdx(i => Math.max(floorIdx, i - 1))}
          onNext={stepForward}
          onReview={() => send('OPEN_REVIEW')}
          onQuestions={expanded ? undefined : () => send('OPEN_REVIEW')}
          lastInSection={lastInSection}
          onFinishSection={finishSection}
        />
      }
      navPanel={
        <QuestionNavPanel
          total={questions.length}
          currentIdx={idx}
          answeredIdxs={answeredIdxs}
          markedIdxs={marked}
          floorIdx={floorIdx}
          ceilIdx={sectionEnd}
          onJump={jump}
          sections={sectionChips}
          onJumpSection={jumpSection}
        />
      }
    >

      <ExamReviewSheet
        visible={running && run.sub === 'reviewing'}
        total={questions.length}
        currentIdx={idx}
        answeredIdxs={answeredIdxs}
        markedIdxs={marked}
        floorIdx={floorIdx}
        ceilIdx={sectionEnd}
        sections={sectionChips}
        onJumpSection={jumpSection}
        onJump={jump}
        onClose={() => send('CLOSE_REVIEW')}
        onSubmit={() => { void submit() }}
        noun={examMode === 'sprint' ? 'sprint' : 'exam'}
      />

      <SectionEndedSheet notice={running ? sectionEnded : null} onContinue={() => setSectionEnded(null)} />

      <ReportQuestionModal
        visible={reportIdx !== null}
        onClose={() => setReportIdx(null)}
        onSubmit={(reason) => {
          const qi = reportIdx
          if (qi == null) return
          const rq = questions[qi]?.q
          if (rq) {
            // Blueprint questions come from upcat_questions; offline-first, never throws.
            void submitQuestionReport(db, {
              questionId: rq.questionId,
              sourceTable: 'upcat_questions',
              questionText: rq.questionText,
              reason,
            })
            setReported(r => ({ ...r, [qi]: true }))
          }
          setReportIdx(null)
        }}
      />
    </RunnerFrame>
  )
}
