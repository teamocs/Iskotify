import { useState, useEffect, useRef } from 'react'
import { View, Text } from 'react-native'
import { useLocalSearchParams, router } from 'expo-router'
import { eq } from 'drizzle-orm'
import { useDb } from '../../../hooks/useDb'
import { useFirstDownload } from '../../../hooks/useFirstDownload'
import { upcatQuestions, upcatPassages } from '../../../db/schema'
import { useRecordSession } from '../../../hooks/useRecordSession'
import { useRecordAttempts } from '../../../hooks/useRecordAttempts'
import { loadAdmissionEstimateSnapshot, type AdmissionEstimateSnapshot } from '../../../hooks/useAdmissionEstimate'
import { estimateDeltaMessage } from '../../../utils/estimateDelta'
import { buildExam, scoreExam, isMissingRequiredFigure, SUBTESTS, type ExamQuestion, type Subtest, type RawUpcatQuestion } from '../../../utils/upcatExam'
import { prefetchSessionImages } from '../../../utils/prefetchQuestionImages'
import { createTimingState, onIdxChange, finalizeTiming, skipTime, stopTiming, type TimingState } from '../../../utils/attemptTiming'
import { secondsUntil } from '../../../utils/sectionClock'
import { buildAttemptRows } from '../../../utils/attemptRows'
import { QuestionCard } from '../../../components/practice/QuestionCard'
import { OptionList } from '../../../components/practice/OptionList'
import { answersAsYouGo } from '../../../components/practice/runner/answersAsYouGo'
import { loadAnswerStyle } from '../../../hooks/useAnswerStyle'
import { selection, success } from '../../../lib/haptics'
import { ReportQuestionModal } from '../../../components/practice/ReportQuestionModal'
import { ExamReviewSheet } from '../../../components/practice/ExamReviewSheet'
import { ResultsScoreCard } from '../../../components/practice/ResultsScoreCard'
import { ExamFocusHeader } from '../../../components/practice/ExamFocusHeader'
import { QuestionNavPanel } from '../../../components/practice/QuestionNavPanel'
import { SessionDownloading, SessionLoading, SessionEmpty, SessionError, SessionReady } from '../../../components/practice/SessionStates'
import { useReviewReveal } from '../../../components/practice/useReviewReveal'
import { RunnerFrame } from '../../../components/practice/runner/RunnerFrame'
import { RunnerActions } from '../../../components/practice/runner/RunnerActions'
import { RunnerReview } from '../../../components/practice/runner/RunnerReview'
import { submitQuestionReport } from '../../../services/questionReports'
import { Screen } from '../../../components/ui/Screen'
import { PageTitle } from '../../../components/ui/PageTitle'
import { Button } from '../../../components/ui/Button'
import { ResultsBreakdown } from '../../../components/practice/ResultsBreakdown'
import { resultCounts, reviewAnswersLabel } from '../../../components/practice/resultsCopy'
import { DetailTopBar, goBackOr } from '../../../components/explore/DetailTopBar'
import { isReached } from '../../../utils/examSubmit'
import { useTheme } from '../../../theme/ThemeContext'
import { spacing, iosTextStyle } from '../../../theme/tokens'
import { useBreakpoint } from '../../../hooks/useBreakpoint'
import { usePreventLeave } from '../../../hooks/usePreventLeave'
import { useBeforeUnloadWarning } from '../../../hooks/useBeforeUnloadWarning'
import { useExamRunPersistence } from '../../../hooks/useExamRunPersistence'
import { useReviewMarks } from '../../../hooks/useReviewMarks'
import { usePausableClock } from '../../../hooks/usePausableClock'
import { confirmAction } from '../../../utils/confirmAction'
import { upcatDrillKind } from '../../../utils/sessionKind'
import { runKeyFor, reorderByIds, remapIndexedById, remapIndexes, remapSingleIndex, isRunExpired, thawRun, timeLeftLabel, clockUsedMs, NO_CLOCK_LIMIT_MS } from '../../../utils/examRunPersistence'
import { practiceAllowanceNow, fullMockAllowedNow } from '../../../services/premiumGate'
import { usePremium } from '../../../hooks/usePremium'
import { trimToAllowance } from '../../../utils/premiumLimits'
import { UpgradeCard, PRACTICE_CAP_BODY, FULL_MOCK_CAP_BODY } from '../../../components/premium/UpgradeCard'
import { lastSeenOrEmpty, getOpenMistakeIds, mistakesInScope } from '../../../services/questionHistory'
import { buildMistakesExam } from '../../../utils/mistakes'
import { runnerReducer, isRunActive } from '../../../utils/runnerReducer'
import { useRunner } from '../../../hooks/useRunner'

/** Route slug + session label of Mistakes mode (app/practice/mistakes.tsx). */
const MISTAKES_SLUG = 'mistakes'

/**
 * The UPCAT runner. `variant: 'mistakes'` (P4, /practice/mistakes) serves the
 * student's open mistakes (utils/mistakes) instead of sampling a subtest, on
 * the same runner: a quick-mode drill, so the free daily cap applies, recorded
 * with topicId 'mistakes'. Everything else (resume, timer, review, reports) is
 * shared.
 */
export default function UpcatExam({ variant }: { variant?: 'mistakes' } = {}) {
  const params = useLocalSearchParams<{ subtest: string; mode?: 'quick' | 'full' }>()
  const isMistakes = variant === 'mistakes'
  const subtestParam = isMistakes ? MISTAKES_SLUG : params.subtest
  const mode = isMistakes ? 'quick' : params.mode
  const homeHref = isMistakes ? '/practice' : '/practice/exam'
  const db = useDb()
  const { theme: t } = useTheme()
  // Redesign M3: the question navigator is a side panel on expanded widths and
  // a sheet (opened from the header) everywhere else.
  const expanded = useBreakpoint() === 'expanded'
  const { recordSession } = useRecordSession()
  const { recordAttempts } = useRecordAttempts()
  const { saveRun, loadRun, clearRun } = useExamRunPersistence()

  // The run lifecycle (hooks/useRunner.ts). 'prestart' is the resume prompt;
  // 'unavailable' is a free-limit cap (`cap` says which) or an empty sample.
  const { run, runRef, send } = useRunner()
  const running = run.status === 'running'
  const submitting = run.status === 'submitting'
  const runActive = isRunActive(run)
  const leaving = running && run.sub === 'leaving'
  // Bumped by "Try again" after a failed question load to re-run the load effect.
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [questions, setQuestions] = useState<ExamQuestion[]>([])
  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  // Answers as you go: the questions already checked, and no clock. Null = answers at the end.
  const [checked, setChecked] = useState<ReadonlySet<number> | null>(null)
  const instant = checked !== null
  const { marked, toggleMark, resetMarks } = useReviewMarks()
  // Question-report state: which indexes were reported + which index the modal is open for.
  const [reported, setReported] = useState<Record<number, boolean>>({})
  const [reportIdx, setReportIdx] = useState<number | null>(null)
  // Post-session Estimated Admission Score delta (only set when the student
  // was already "ready" — four subtests unlocked — both before and after).
  const [scoreDelta, setScoreDelta] = useState<string | null>(null)
  // Sitting start (ms): reset when a run starts and restored from the saved run on
  // resume, so duration and the attempt key describe the real sitting.
  const [startedAt, setStartedAt] = useState(() => Date.now())
  // Indexes the student has actually seen; unreached questions are not written as attempts.
  const visitedRef = useRef<Set<number>>(new Set())
  // The saved run's time already ran out: offer Submit / Discard instead of Resume.
  const [resumeStale, setResumeStale] = useState(false)
  const [submitStale, setSubmitStale] = useState(false)
  // Fix 1: resume-in-progress-run state.
  const savedRunRef = useRef<Awaited<ReturnType<typeof loadRun>>>(null)
  const parsedRef = useRef<RawUpcatQuestion[]>([])
  // Mistakes mode: the open mistakes (newest first), read once per load, and
  // which served questions are mistakes (the rest are passage-set companions).
  const openMistakesRef = useRef<string[]>([])
  const [mistakeIds, setMistakeIds] = useState<Set<string>>(() => new Set())
  // Mistakes is UPCAT-only: without UPCAT in focus the route shows a short note.
  const [mistakesOutOfScope, setMistakesOutOfScope] = useState(false)
  const rawPassagesRef = useRef<{ setId: string; subtest: string; passageText: string }[]>([])
  const runKey = runKeyFor('upcat', subtestParam ?? 'all', mode === 'quick' ? 'quick' : 'full')
  // Countdown timer (UPCAT pace ≈ 60s/question). Auto-submits at zero. endTime is
  // an absolute timestamp so the clock stays accurate even if the interval drifts.
  const SECONDS_PER_QUESTION = 60
  const [endTime, setEndTime] = useState<number | null>(null)
  // Leaving stops a drill's clock. The full mock's keeps running, like the real exam.
  const isMock = upcatDrillKind(subtestParam, mode) === 'mock'
  const noun = isMock ? 'exam' : 'drill'
  /** The saved run with the clock it resumes on. */
  const savedRunNow = () => {
    const saved = savedRunRef.current
    return saved && !isMock ? thawRun(saved, Date.now()) : saved
  }
  const submitRef = useRef<() => void>(() => {})
  // Fix 3: "Review mistakes" (the results screen's primary action) opens every
  // review section at once, as in the mock exam runner.
  const review = useReviewReveal()
  // P3 Full Access: which free limit stopped a new run (never set with the paywall flag off).
  const [cap, setCap] = useState<'practice' | 'mock' | null>(null)
  const { unlimited: premiumUnlimited } = usePremium()

  // Per-question timing (Task D) — see app/practice/exam/[slug].tsx for the
  // same pattern: starts once the run starts, then accumulates elapsed ms per
  // index as idx changes.
  const timingRef = useRef<TimingState | null>(null)
  const { paused, saveTick } = usePausableClock(running && !isMock, away => {
    setEndTime(end => (end == null ? null : end + away))
    if (timingRef.current) timingRef.current = skipTime(timingRef.current, away)
  })
  useEffect(() => {
    if (runActive && timingRef.current === null) {
      // A resumed run's checked questions are done: reading them again adds no answering time.
      timingRef.current = { ...createTimingState(idx, Date.now()), stopped: [...(checked ?? [])] }
    }
  }, [runActive, idx, checked])
  useEffect(() => {
    if (timingRef.current) {
      timingRef.current = onIdxChange(timingRef.current, idx, Date.now())
    }
  }, [idx])
  useEffect(() => {
    if (runActive) visitedRef.current.add(idx)
  }, [runActive, idx])

  function parseOptions(raw: string | null | undefined): string[] {
    try {
      const v = JSON.parse(raw ?? '[]')
      return Array.isArray(v) ? (v as string[]) : []
    } catch {
      return []
    }
  }

  /** Builds a brand-new sample from the already-fetched pool and arms the timer. */
  async function buildFreshExam() {
    // A load that re-runs mid-run or on results must not swap the sample (checked
    // again after the awaits below, which a Resume tap can overtake).
    const canStart = () => runnerReducer(runRef.current, { type: 'START' }) !== runRef.current
    if (!canStart()) return
    const showAnswers = !isMock && (await loadAnswerStyle()) === 'as-you-go'
    let built: ExamQuestion[]
    if (isMistakes) {
      const m = buildMistakesExam(parsedRef.current, rawPassagesRef.current, openMistakesRef.current)
      setMistakeIds(m.mistakeIds)
      built = m.questions
    } else {
      const targetSubtests: Subtest[] = subtestParam === 'all' ? [...SUBTESTS] : [subtestParam as Subtest]
      const quick = mode === 'quick'
      // P4: a NEW quick drill is unseen-first (a full run serves every question
      // anyway, and a resumed run is rebuilt from its saved ids, never here).
      const seen = quick
        ? await lastSeenOrEmpty(db, 'upcat_questions', parsedRef.current.filter(q => (targetSubtests as string[]).includes(q.subtest)).map(q => q.questionId))
        : undefined
      built = targetSubtests.flatMap(st =>
        buildExam(parsedRef.current, rawPassagesRef.current, { subtest: st, mode: quick ? 'quick' : 'full', seen }),
      )
    }
    // P3 Full Access: a free student gets one full mock and 30 practice questions
    // a day. Both checks answer "no limit" with the paywall flag off. A saved run
    // (Resume) is never gated: it already started.
    if (built.length > 0) {
      if (upcatDrillKind(subtestParam, mode) === 'mock') {
        if (!(await fullMockAllowedNow(db, 'upcat', runKey))) {
          if (canStart()) { setCap('mock'); send('UNAVAILABLE') }
          return
        }
      } else {
        const allowance = await practiceAllowanceNow(db, runKey)
        if (allowance <= 0) {
          if (canStart()) { setCap('practice'); send('UNAVAILABLE') }
          return
        }
        // Whole passage sets only (see trimToAllowance for the exact rule).
        if (built.length > allowance) built = trimToAllowance(built, allowance)
      }
    }
    if (!canStart()) return
    setQuestions(built)
    setChecked(showAnswers ? new Set() : null)
    setStartedAt(Date.now())
    visitedRef.current = new Set()
    prefetchSessionImages(built) // fire-and-forget; never blocks session start
    if (built.length) setEndTime(Date.now() + (showAnswers ? NO_CLOCK_LIMIT_MS : built.length * SECONDS_PER_QUESTION * 1000))
    send(built.length ? 'START' : 'UNAVAILABLE')
  }

  // P3 Full Access arrived (e.g. bought from the cap card): leave the cap and
  // build the run from the questions already loaded. Runs only when the premium
  // state CHANGES (not on every phase change), so a gate that still says no can
  // never loop.
  useEffect(() => {
    if (run.status !== 'unavailable' || !cap || !premiumUnlimited) return
    setCap(null)
    send('LOAD')
    void buildFreshExam()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [premiumUnlimited])

  useEffect(() => {
    void (async () => {
      try {
        const [qRows, pRows] = await Promise.all([
          db.select().from(upcatQuestions).where(eq(upcatQuestions.status, 'published')),
          db.select().from(upcatPassages),
        ])
        const parsed = qRows.map(r => ({
          questionId: r.questionId,
          subtest: r.subtest,
          questionText: r.questionText,
          options: parseOptions(r.options),
          correctIndex: r.correctIndex,
          explanation: r.explanation,
          setId: r.setId,
          setPosition: r.setPosition,
          topic: r.topic ?? null,
          optionExplanations: parseOptions(r.optionExplanations) as (string | null)[],
          strategyTip: r.strategyTip ?? null,
          hasVisual: !!r.hasVisual,
          imageUrl: r.imageUrl ?? null,
          imageAlt: r.imageAlt ?? null,
          imageWidth: r.imageWidth ?? null,
          imageHeight: r.imageHeight ?? null,
        }))
        const passages = pRows.map(p => ({ setId: p.setId, subtest: p.subtest, passageText: p.passageText }))
        parsedRef.current = parsed
        rawPassagesRef.current = passages
        if (isMistakes) {
          const inScope = await mistakesInScope(db)
          setMistakesOutOfScope(!inScope)
          openMistakesRef.current = inScope ? await getOpenMistakeIds(db) : []
          setMistakeIds(new Set(openMistakesRef.current))
        }

        // Fix 1: a saved in-progress run pre-empts starting a brand-new sample —
        // ask the student first (there's no separate prestart screen on this
        // route, so this doubles as one).
        const run = await loadRun(runKey)
        if (run && run.questionIds.length > 0) {
          savedRunRef.current = run
          setResumeStale(isRunExpired(savedRunNow() ?? run, Date.now()))
          send('READY')
          return
        }

        // The mock's clock runs even when the student is away, so it never starts unseen.
        if (waitedRef.current && isMock && parsed.length > 0) send('READY')
        else await buildFreshExam()
      } catch (err) {
        // A read failure is not an empty bank: offer a retry rather than the
        // "no questions" page (and never hang on loading).
        console.warn('[practice] question load failed:', err)
        send('LOAD_FAILED')
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, subtestParam, mode, loadAttempt, isMistakes])

  // Opened before the questions had downloaded: loads again when they arrive.
  const waitedRef = useRef(false)
  const nothingToServe = run.status === 'unavailable' && !cap && !isMistakes
  const download = useFirstDownload(nothingToServe, () => { waitedRef.current = true; send('LOAD'); setLoadAttempt(n => n + 1) })

  /** Fix 1: rebuild the exact previously-sampled question set from the saved
   *  run's question ids, restoring answers/position/timer. A run whose time
   *  already ran out never gets here through "Resume": the prompt offers
   *  Submit / Discard instead. */
  function restoreRun(): boolean {
    const run = savedRunNow()
    if (!run) return false
    const ordered = reorderByIds<RawUpcatQuestion, 'questionId'>(
      parsedRef.current.filter(q => !isMissingRequiredFigure(q)),
      run.questionIds,
      'questionId',
    )
    if (ordered.length === 0) {
      void clearRun(run.runKey)
      void buildFreshExam()
      return false
    }
    const passageById = new Map(rawPassagesRef.current.map(p => [p.setId, p.passageText]))
    const built: ExamQuestion[] = ordered.map(q => ({ ...q, passageText: q.setId ? (passageById.get(q.setId) ?? null) : null }))
    setQuestions(built)
    // Review finding #1: remap answers/idx through the surviving id order —
    // reorderByIds() compacted away vanished questions, so the ORIGINAL
    // indices no longer point at the same questions.
    const newIds = built.map(q => q.questionId)
    setAnswers(remapIndexedById(run.questionIds, newIds, run.answers))
    resetMarks(remapIndexes(run.questionIds, newIds, run.marked ?? []))
    setChecked(run.checked ? new Set(remapIndexes(run.questionIds, newIds, run.checked)) : null)
    const restoredIdx = remapSingleIndex(run.questionIds, newIds, run.idx)
    setIdx(restoredIdx)
    setEndTime(run.endTime)
    setStartedAt(run.startedAt)
    // Reached = answered, or visited up to the saved position.
    const reached = new Set<number>(Object.keys(remapIndexedById(run.questionIds, newIds, run.answers)).map(Number))
    for (let i = 0; i <= restoredIdx; i++) reached.add(i)
    visitedRef.current = reached
    send('START')
    return true
  }

  function resumeExam() {
    // A mock's clock can run out while this prompt is open: offer Submit / Discard then.
    const saved = savedRunNow()
    if (saved && isRunExpired(saved, Date.now())) { setResumeStale(true); return }
    restoreRun()
  }

  /** "Submit what I answered" on a run whose time ran out: restore it, then submit it as it stands. */
  function submitStaleRun() {
    if (restoreRun()) setSubmitStale(true)
  }

  const startingOverRef = useRef(false)
  async function startOver() {
    if (startingOverRef.current) return
    startingOverRef.current = true
    try {
      const saved = savedRunNow()
      // Checked answers were already explained, so they count as practice done
      // (and toward the free daily limit) even though the rest is thrown away.
      if (saved?.checked?.length) {
        const byId = new Map(parsedRef.current.map(q => [q.questionId, q]))
        const done = saved.checked.flatMap(i => {
          const q = byId.get(saved.questionIds[i] ?? '')
          const pick = saved.answers[i]
          return q && pick !== undefined ? [{ q: { ...q, passageText: null } as ExamQuestion, pick }] : []
        })
        await recordRun({
          questions: done.map(d => d.q),
          answers: Object.fromEntries(done.map((d, i) => [i, d.pick])),
          reached: new Set(),
          elapsedByIdx: {}, // not kept with a saved run; 0 means not measured
          startedAt: saved.startedAt,
          activeMs: clockUsedMs(NO_CLOCK_LIMIT_MS, saved.endTime, Date.now()),
          result: scoreExam(done.map(d => ({ subtest: d.q.subtest, correct: d.pick === d.q.correctIndex }))),
        })
      } else if (saved) {
        void clearRun(saved.runKey)
      }
      savedRunRef.current = null
      await buildFreshExam()
    } finally {
      startingOverRef.current = false
    }
  }

  // Fix 1: persist answers/position/timer on every change while in progress, and
  // again on leaving or pausing: a stopped clock counts from the last save.
  // Review finding #2: only while running — never once submit has started (see
  // exam/[slug].tsx's save effect comment for the full rationale).
  useEffect(() => {
    if (!running || questions.length === 0) return
    void saveRun({
      runKey,
      kind: 'upcat',
      slug: subtestParam ?? 'all',
      mode: mode === 'quick' ? 'quick' : 'full',
      questionIds: questions.map(q => q.questionId),
      sectionNames: questions.map(q => q.subtest),
      answers,
      marked: [...marked],
      checked: checked && [...checked],
      idx,
      sectionIdx: 0,
      floorIdx: 0,
      endTime,
      sectionEndTime: null,
      startedAt,
    }).catch(err => console.warn('[practice/upcat/[subtest]] saveRun failed:', err))
  }, [running, runKey, subtestParam, mode, questions, answers, marked, checked, idx, endTime, startedAt, saveRun, saveTick, leaving])

  // Fix 1: leave-confirmation while running. If the timer submitted while the dialog
  // was open, CONFIRM_LEAVE is refused and nothing guards leaving any more: just go.
  const confirmLeave = () => {
    confirmAction(
      isMock ? 'Leave the mock exam?' : 'Leave this drill?',
      isMock ? 'Your answers are saved, but the clock keeps running.'
        : instant ? 'Your answers are saved. You can pick up where you left off.'
          : 'Your answers are saved, and the clock stops until you come back.',
      'Leave',
      () => { if (!send('CONFIRM_LEAVE')) goBackOr(homeHref) },
      { cancelLabel: 'Stay', destructive: true },
    )
  }
  usePreventLeave(running && !leaving, confirmLeave)
  useEffect(() => {
    if (leaving) goBackOr(homeHref)
  }, [leaving, homeHref])
  // After a web reload or deep link there is no back entry, so router.back() never
  // reaches the guard above: ask here.
  const leave = () => { if (running && !router.canGoBack()) confirmLeave(); else goBackOr(homeHref) }
  // Review finding #3: web-only tab-close warning + immediate persist flush.
  useBeforeUnloadWarning(runActive)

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
      console.warn('[practice/upcat/[subtest]] submit failed:', err)
      send('SUBMIT_FAILED')
    }
  }

  /** Scored over REACHED questions only, the same set as the attempt rows. */
  function scoreReached() {
    return scoreExam(questions.flatMap((q, i) => isReached(i, answers, visitedRef.current)
      ? [{ subtest: q.subtest, correct: answers[i] === q.correctIndex }] : []))
  }

  /** Ends one run: forgets the saved copy, then writes its attempts and session rows. */
  async function recordRun(r: {
    questions: ExamQuestion[]; answers: Record<number, number>; reached: ReadonlySet<number>
    elapsedByIdx: Record<number, number>; startedAt: number; activeMs?: number; result: ReturnType<typeof scoreExam>
  }) {
    // Task D: per-question attempt rows, written before recordSession so
    // they're committed before recordSession's fire-and-forget backup push.
    const rows = buildAttemptRows({
      sessionKey: r.startedAt,
      sourceTable: 'upcat_questions',
      listingSlug: 'upcat',
      questions: r.questions.map(q => ({
        questionId: q.questionId,
        correctIndex: q.correctIndex,
        subtest: q.subtest,
        topic: q.topic ?? null,
      })),
      answers: r.answers,
      elapsedByIdx: r.elapsedByIdx,
      reached: r.reached,
    })

    // Fix 1: run finished — stop offering "Resume" for a completed attempt. Only
    // once everything above (the part that can throw) worked: a failed submit
    // keeps the saved run.
    try {
      await clearRun(runKey)
    } catch (err) {
      console.warn('[practice/upcat/[subtest]] clearRun failed:', err)
    }

    // Finding #2: telemetry is best-effort — it must never gate the results
    // screen. The run is already 'submitting'; if this insert rejects
    // (disk full, storage quota, etc.) the student must still reach
    // results, not get stranded behind the double-submit guard.
    try {
      await recordAttempts(rows)
    } catch (err) {
      console.warn('[practice/upcat/[subtest]] recordAttempts failed:', err)
    }

    await Promise.allSettled(
      Object.keys(r.result.bySubtest).map(st => {
        const b = r.result.bySubtest[st]!
        return recordSession({
          listingSlug: 'upcat',
          // Mistakes mode is labelled by its topic; a subtest run has none.
          topicId: isMistakes ? MISTAKES_SLUG : '',
          deckId: '',
          score: b.correct,
          total: b.total,
          startTime: r.startedAt,
          activeMs: r.activeMs,
          subtest: st,
          kind: upcatDrillKind(subtestParam, mode),
          attemptKey: r.startedAt,
        }).catch(err => console.warn('[practice/upcat/[subtest]] recordSession failed:', err))
      }),
    )
  }

  async function submitRun() {
    const result = scoreReached()
    // A drill's study time is the time on its clock, not the hours it was left paused.
    const activeMs = isMock ? undefined : clockUsedMs(instant ? NO_CLOCK_LIMIT_MS : questions.length * SECONDS_PER_QUESTION * 1000, endTime, Date.now())

    // Post-session delta: snapshot the on-device estimate before this
    // session's attempts are written. Best-effort — must never block
    // reaching results, same convention as the telemetry insert below.
    let beforeEstimate: AdmissionEstimateSnapshot | null = null
    try {
      beforeEstimate = await loadAdmissionEstimateSnapshot(db)
    } catch (err) {
      console.warn('[practice/upcat/[subtest]] pre-session estimate snapshot failed:', err)
    }

    await recordRun({
      questions, answers, reached: visitedRef.current, startedAt, activeMs, result,
      elapsedByIdx: timingRef.current ? finalizeTiming(timingRef.current, Date.now()) : {},
    })

    // Post-session delta: snapshot again now that this session's attempts are
    // recorded, and show the change only if the student was already ready
    // before (otherwise there is no prior estimate to compare against).
    try {
      const afterEstimate = await loadAdmissionEstimateSnapshot(db)
      setScoreDelta(estimateDeltaMessage(beforeEstimate, afterEstimate))
    } catch (err) {
      console.warn('[practice/upcat/[subtest]] post-session estimate snapshot failed:', err)
    }
  }
  submitRef.current = submit  // keep the timer's auto-submit pointed at the latest closure

  // Countdown, checked against the absolute endTime each second (the header shows its
  // own clock, so a second passing does not redraw this screen); auto-submits ONCE when it reaches zero. If that submit fails, the
  // timer does not retry every second; the student retries from the review sheet.
  const timerSubmittedRef = useRef(false)
  // "Submit what I answered" on an expired run: submit once the restored run is up
  // (it counts as the timer's submit). Declared BEFORE the countdown effect so the
  // run is already submitting when that runs.
  useEffect(() => {
    if (!running || !submitStale) return
    setSubmitStale(false)
    timerSubmittedRef.current = true
    void submitRef.current()
  }, [running, submitStale])
  useEffect(() => {
    if (!running || paused || endTime == null || instant) return
    const tick = () => {
      if (runRef.current.status !== 'running') return
      if (secondsUntil(endTime) <= 0 && !timerSubmittedRef.current) {
        timerSubmittedRef.current = true
        submitRef.current()
      }
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [running, paused, endTime, instant, runRef])

  // ── Redesign M3: render ────────────────────────────────────────────────────
  // Same frame as app/practice/exam/[slug].tsx: pages (<Screen>) around the
  // run, a focus-mode runner (RunnerFrame) during it. One maroon action per phase.

  if (run.status === 'loading') {
    return <SessionLoading label={isMistakes ? 'Loading your mistakes' : isMock ? 'Loading exam' : 'Loading drill'} fallbackHref={homeHref} />
  }

  if (run.status === 'error') {
    return (
      <SessionError
        fallbackHref={homeHref}
        onRetry={() => { send('LOAD'); setLoadAttempt(n => n + 1) }}
      />
    )
  }

  if (run.status === 'unavailable' && cap) {
    return (
      <Screen header={<DetailTopBar bare fallbackHref={homeHref} />}>
        <View style={{ gap: spacing.md }}>
          {cap === 'mock' ? (
            <UpgradeCard title="One free full mock per exam" body={FULL_MOCK_CAP_BODY} source="full_mock_cap" />
          ) : (
            <UpgradeCard title="That's today's free practice" body={PRACTICE_CAP_BODY} source="practice_cap" />
          )}
          <Button
            label={isMistakes ? 'Back to Practice' : 'Back to UPCAT practice'}
            variant="secondary"
            fullWidth
            onPress={() => router.replace(homeHref)}
          />
        </View>
      </Screen>
    )
  }

  if (run.status === 'prestart' && !savedRunRef.current) {
    return <SessionReady title="Your mock exam is ready" fallbackHref={homeHref} onStart={() => { void buildFreshExam() }} />
  }

  if (run.status === 'prestart') {
    const resumeRun = savedRunNow() ?? { endTime: null, checked: null }
    return (
      <Screen header={<DetailTopBar bare fallbackHref={homeHref} />}>
        <PageTitle
          title={resumeStale ? 'Your last attempt ran out of time' : 'Resume where you left off?'}
          lead={resumeStale
            ? 'You can submit the answers you gave (questions you never reached are not counted), or discard that attempt and start fresh.'
            : isMock
              ? `Your answers are saved, but the clock kept running: ${timeLeftLabel(resumeRun, Date.now())}.`
              : resumeRun.checked
                ? 'Your answers are saved, and there is no clock.'
                : `Your answers are saved, and the clock stopped when you left: ${timeLeftLabel(resumeRun, Date.now())}.`}
        />
        <View style={{ gap: spacing.sm }}>
          {resumeStale ? (
            <>
              <Button label="Submit what I answered" onPress={submitStaleRun} fullWidth size="lg" />
              <Button label="Discard" variant="secondary" fullWidth onPress={() => { void startOver() }} />
            </>
          ) : (
            <>
              <Button label="Resume where you left off" onPress={resumeExam} fullWidth size="lg" />
              <Button label="Start over" variant="secondary" fullWidth onPress={() => { void startOver() }} />
            </>
          )}
        </View>
      </Screen>
    )
  }

  // Nothing to run: the sample came out empty.
  if (nothingToServe && download === 'checking') return <SessionLoading label="Loading drill" fallbackHref="/practice/upcat" />
  if (nothingToServe && download === 'downloading') return <SessionDownloading fallbackHref="/practice/upcat" actionLabel="Back to UPCAT practice" />
  if (run.status === 'unavailable') {
    if (isMistakes && mistakesOutOfScope) {
      return (
        <SessionEmpty
          title="Mistakes covers UPCAT practice."
          body="Add UPCAT to your focus exams to retry the UPCAT questions you missed."
          fallbackHref="/practice"
          actionLabel="Practice"
        />
      )
    }
    if (isMistakes) {
      return (
        <SessionEmpty
          title="No mistakes to review."
          body="Questions you get wrong will show up here."
          fallbackHref="/practice"
          actionLabel="Practice"
        />
      )
    }
    return (
      <SessionEmpty
        title="No questions for this subtest yet"
        body="Its questions are still being written. Check back soon, or practise another subtest in the meantime."
        fallbackHref="/practice/upcat"
        actionLabel="Back to UPCAT practice"
      />
    )
  }

  if (run.status === 'results') {
    const res = scoreReached()
    const unreached = questions.length - res.overall.total
    const pct = res.overall.total ? Math.round((res.overall.correct / res.overall.total) * 100) : 0
    const counts = resultCounts(questions, answers, i => isReached(i, answers, visitedRef.current))
    const label = subtestParam === 'all' ? 'the full mock' : (subtestParam ?? 'this subtest')
    // Mistakes mode counts only the missed questions (not their passage-set companions).
    const missed = questions.filter((q, i) => mistakeIds.has(q.questionId) && isReached(i, answers, visitedRef.current))
    const fixed = missed.filter(q => answers[questions.indexOf(q)] === q.correctIndex).length
    return (
      <Screen scrollRef={review.scrollRef}>
        <View style={{ gap: spacing.xxl, paddingTop: spacing.lg }}>
          {/* Peak-end moment: warm, short, then the facts. Never a verdict. */}
          <PageTitle
            title="Practice complete."
            lead={isMistakes
              ? `You fixed ${fixed} of ${missed.length} mistake${missed.length === 1 ? '' : 's'}.`
              : `Here is how ${label} went. Every session shows you what to practise next.`}
          />

          {/* Fix 3 + P4: one neutral ring regardless of score — no pass/fail colouring.
              The estimate delta is the only headline, and only when it exists. */}
          <ResultsScoreCard
            pct={pct}
            correct={res.overall.correct}
            total={res.overall.total}
            wrong={counts.wrong}
            skipped={counts.skipped}
            headline={scoreDelta}
          />

          <ResultsBreakdown
            rows={Object.entries(res.bySubtest).map(([st, b]) => ({
              name: st, correct: b.correct, total: b.total, pct: b.total ? Math.round((b.correct / b.total) * 100) : 0,
            }))}
          />
          {unreached > 0 ? (
            <Text style={iosTextStyle('caption', t.textSecondary)} maxFontSizeMultiplier={2}>
              Questions you never reached are not counted.
            </Text>
          ) : null}

          <RunnerReview
            items={questions.map(q => ({
              id: q.questionId,
              sectionName: q.subtest,
              questionText: q.questionText,
              options: q.options,
              correctIndex: q.correctIndex,
              explanation: q.explanation,
              optionExplanations: q.optionExplanations,
              strategyTip: q.strategyTip,
              imageUrl: q.imageUrl,
              imageAlt: q.imageAlt,
              imageWidth: q.imageWidth,
              imageHeight: q.imageHeight,
            }))}
            answers={answers}
            expandAll={review.revealed}
            onLayout={review.onReviewLayout}
          />

          {/* Fix 3 + P4: one primary "Review N answers", a tinted drill, the way back quiet. */}
          <View style={{ gap: spacing.sm }}>
            <Button label={reviewAnswersLabel(counts.wrong + counts.skipped)} onPress={review.reveal} fullWidth size="lg" />
            <Button
              label={isMistakes ? 'Retry mistakes' : `Retake ${noun}`}
              variant="tinted"
              fullWidth
              onPress={() => router.replace(isMistakes ? '/practice/mistakes' : `/practice/upcat/${subtestParam}?mode=${mode}`)}
            />
            <Button
              label={isMistakes ? 'Back to Practice' : 'Back to mock exams'}
              variant="ghost"
              fullWidth
              onPress={() => router.replace(homeHref)}
            />
          </View>
        </View>
      </Screen>
    )
  }

  const q = questions[idx]!
  const sel = answers[idx]
  const answeredIdxs = new Set(Object.keys(answers).map(Number))
  const isLast = idx === questions.length - 1
  const jump = (i: number) => { if (!submitting) setIdx(i) }
  const revealed = !!checked?.has(idx)
  const check = () => {
    if (sel === q.correctIndex) success(); else selection()
    if (timingRef.current) timingRef.current = stopTiming(timingRef.current, Date.now())
    setChecked(prev => new Set(prev).add(idx))
  }
  const asYouGo = answersAsYouGo({ instant, revealed, selectedIndex: sel, correctIndex: q.correctIndex, why: q, onCheck: check })
  // Every answer is already known, so with nothing left out there is nothing to review.
  const finish = () => { if (instant && answeredIdxs.size === questions.length) void submit(); else send('OPEN_REVIEW') }

  return (
    <RunnerFrame
      pageKey={idx}
      header={
        <ExamFocusHeader
          title={isMistakes
            ? `Mistakes · ${mistakeIds.has(q.questionId) ? 'missed before' : 'same passage'}`
            : subtestParam === 'all' ? `Full mock · ${q.subtest}` : (subtestParam ?? q.subtest)}
          position={idx + 1}
          total={questions.length}
          answered={answeredIdxs.size}
          endTime={instant ? null : endTime}
          ticking={running && !paused}
          onLeave={leave}
          leaveLabel={`Leave ${noun}`}
          onMark={() => { if (!submitting) toggleMark(idx) }}
          marked={marked.has(idx)}
        />
      }
      question={
        <QuestionCard
          questionText={q.questionText}
          passageText={q.passageText}
          imageUrl={q.imageUrl}
          imageAlt={q.imageAlt}
          imageWidth={q.imageWidth}
          imageHeight={q.imageHeight}
          reported={!!reported[idx]}
          onReport={() => setReportIdx(idx)}
        />
      }
      options={
        <OptionList
          options={q.options}
          selectedIndex={sel}
          disabled={submitting}
          reveal={asYouGo.reveal}
          onSelect={oi => { if (!submitting) setAnswers(a => ({ ...a, [idx]: oi })) }}
        />
      }
      feedback={asYouGo.feedback}
      moreLabel={asYouGo.moreLabel}
      actions={
        // Fix 2: the last question never submits directly — it opens the review sheet.
        <RunnerActions
          isLast={isLast}
          canGoBack={idx > 0}
          answered={sel !== undefined}
          submitting={submitting}
          onBack={() => setIdx(i => Math.max(0, i - 1))}
          onQuestions={expanded ? undefined : () => send('OPEN_REVIEW')}
          onSkip={() => setIdx(i => Math.min(i + 1, questions.length - 1))}
          onNext={() => setIdx(i => Math.min(i + 1, questions.length - 1))}
          onReview={finish}
          onCheck={asYouGo.onCheck}
          lastLabel={asYouGo.lastLabel}
        />
      }
      navPanel={
        <QuestionNavPanel
          total={questions.length}
          currentIdx={idx}
          answeredIdxs={answeredIdxs}
          markedIdxs={marked}
          onJump={jump}
        />
      }
    >
      <ExamReviewSheet
        visible={running && run.sub === 'reviewing'}
        total={questions.length}
        currentIdx={idx}
        answeredIdxs={answeredIdxs}
        markedIdxs={marked}
        onJump={jump}
        onClose={() => send('CLOSE_REVIEW')}
        onSubmit={() => { void submit() }}
        noun={noun}
      />

      <ReportQuestionModal
        visible={reportIdx !== null}
        onClose={() => setReportIdx(null)}
        onSubmit={(reason) => {
          const qi = reportIdx
          if (qi == null) return
          const rq = questions[qi]
          if (rq) {
            // UPCAT practice questions come from upcat_questions; offline-first, never throws.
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
