import React from 'react'
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react-native'
import { pressSubmit, reviewAndSubmit } from '../../../../test-utils/submitRun'
import { Alert } from 'react-native'
import UpcatExam from '../[subtest]'

// ---------------------------------------------------------------------------
// Mocks — same conventions as FlashcardExam.test.tsx / diagnostic/index.test.tsx
// ---------------------------------------------------------------------------

const mockPush = jest.fn()
const mockReplace = jest.fn()
const mockRouterBack = jest.fn()
let mockCanGoBack = true
let mockSearchParams: { subtest?: string; mode?: string } = {}

jest.mock('expo-router', () => ({
  router: {
    push: (...a: unknown[]) => mockPush(...a),
    replace: (...a: unknown[]) => mockReplace(...a),
    back: (...a: unknown[]) => mockRouterBack(...a),
    canGoBack: () => mockCanGoBack,
  },
  useLocalSearchParams: () => mockSearchParams,
}))

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}))


// Redesign M3: the runner's frame changes with the window size class.
let mockBp: 'compact' | 'medium' | 'expanded' = 'compact'
jest.mock('../../../../hooks/useBreakpoint', () => ({
  ...jest.requireActual('../../../../hooks/useBreakpoint'),
  useBreakpoint: () => mockBp,
}))

jest.mock('../../../../services/questionReports', () => ({
  submitQuestionReport: jest.fn().mockResolvedValue(undefined),
}))

const mockRecordSession = jest.fn(() => Promise.resolve())
jest.mock('../../../../hooks/useRecordSession', () => ({
  useRecordSession: () => ({ recordSession: mockRecordSession }),
}))

const mockRecordAttempts = jest.fn().mockResolvedValue(undefined)
jest.mock('../../../../hooks/useRecordAttempts', () => ({
  useRecordAttempts: () => ({ recordAttempts: mockRecordAttempts }),
}))

// Post-session delta (Task 5): the screen snapshots the on-device estimate
// before and after writing this session's attempts, via the same pipeline
// hooks/useAdmissionEstimate.ts exposes for the results screen. Mocked here
// so this file doesn't need to simulate the full settings/attempts/cutoffs
// query chain — that pipeline has its own tests in useAdmissionEstimate.test.ts.
const mockLoadSnapshot = jest.fn()
jest.mock('../../../../hooks/useAdmissionEstimate', () => ({
  loadAdmissionEstimateSnapshot: (...args: unknown[]) => mockLoadSnapshot(...args),
}))

// Fix 1 — leave-confirmation + resume persistence. Behaviorally covered by
// their own unit tests; here we only observe how the screen calls them.
const mockUsePreventLeave = jest.fn()
jest.mock('../../../../hooks/usePreventLeave', () => ({
  usePreventLeave: (...a: unknown[]) => mockUsePreventLeave(...a),
}))

// F14: these suites run exam style (answers at the end, on a clock) unless a test says otherwise.
let mockAnswerStyle: 'as-you-go' | 'at-end' = 'at-end'
jest.mock('../../../../hooks/useAnswerStyle', () => ({ loadAnswerStyle: async () => mockAnswerStyle }))

const mockSaveRun = jest.fn().mockResolvedValue(undefined)
const mockLoadRun = jest.fn().mockResolvedValue(null)
const mockClearRun = jest.fn().mockResolvedValue(undefined)
jest.mock('../../../../hooks/useExamRunPersistence', () => ({
  useExamRunPersistence: () => ({ saveRun: mockSaveRun, loadRun: mockLoadRun, clearRun: mockClearRun }),
}))

// P3 Full Access gates. Default: no limit (paywall flag off), so every test
// above runs exactly as before; the 'free limits' block below sets them.
const mockGate = { allowance: Infinity, fullMockAllowed: true }
jest.mock('../../../../services/premiumGate', () => ({
  practiceAllowanceNow: jest.fn(async () => mockGate.allowance),
  fullMockAllowedNow: jest.fn(async () => mockGate.fullMockAllowed),
}))

// The live premium state (default: flag off, no limit). Tests flip it and rerender.
const mockPremium = { enabled: false, isPremium: false, unlimited: true, loading: false }
jest.mock('../../../../hooks/usePremium', () => ({ usePremium: () => ({ ...mockPremium, refresh: async () => mockPremium.isPremium }) }))

// P4 unseen-first sampling: the student's last-seen map (default: nothing seen).
let mockLastSeen = new Map<string, number>()
const mockLastSeenOrEmpty = jest.fn(async (..._a: unknown[]) => mockLastSeen)
jest.mock('../../../../services/questionHistory', () => ({
  lastSeenOrEmpty: (...a: unknown[]) => mockLastSeenOrEmpty(...a),
  getOpenMistakeIds: jest.fn(async () => []),
}))

let mockQuestionRows: any[] = []
let mockPassageRows: any[] = []

// A single stable `db` object (NOT a fresh literal per call) — the screen's
// load effect depends on [db, subtestParam], so a fresh object per useDb()
// call would refire the fetch on every re-render and never settle in 'exam'.
const mockBank = jest.fn(async () => ({ size: 0, syncedAt: 1 }))
jest.mock('../../../../services/questionBank', () => ({ readQuestionBank: () => mockBank() }))

jest.mock('../../../../hooks/useDb', () => {
  // A value that is BOTH directly awaitable (thenable) and chains `.where()` —
  // mirrors real drizzle's query builder, since the SUT awaits
  // `db.select().from(upcatPassages)` with no `.where()` at all, while
  // `db.select().from(upcatQuestions).where(...)` chains one.
  function fromResult(rows: any[]) {
    const p: any = Promise.resolve(rows)
    p.where = () => Promise.resolve(rows)
    return p
  }
  const db = {
    select: () => ({
      from: (table: unknown) => {
        const { upcatPassages: passagesTable } = require('../../../../db/schema')
        if (table === passagesTable) return fromResult(mockPassageRows)
        return fromResult(mockQuestionRows)
      },
    }),
  }
  return { useDb: () => db }
})

/** Fix 2: the last question opens a review sheet instead of submitting
 *  directly — drives that flow through to an actual submit() call. */
const reviewAndConfirmSubmit = () => reviewAndSubmit(/submit (exam|drill)/i)

describe('UpcatExam', () => {
  let alertSpy: jest.SpyInstance

  beforeEach(() => {
    mockBank.mockResolvedValue({ size: 0, syncedAt: 1 })
    jest.useRealTimers()
    mockBp = 'compact'
    mockAnswerStyle = 'at-end'
    mockPush.mockReset()
    mockReplace.mockReset()
    mockRouterBack.mockClear()
    mockCanGoBack = true
    mockRecordSession.mockClear()
    mockRecordAttempts.mockClear()
    mockUsePreventLeave.mockClear()
    mockSaveRun.mockClear()
    mockLoadRun.mockClear().mockResolvedValue(null)
    mockClearRun.mockClear()
    mockSearchParams = {}
    mockGate.allowance = Infinity
    mockGate.fullMockAllowed = true
    Object.assign(mockPremium, { enabled: false, isPremium: false, unlimited: true, loading: false })
    mockQuestionRows = []
    mockPassageRows = []
    mockLoadSnapshot.mockReset()
    // Default: not ready either before or after — no prior estimate to compare.
    mockLoadSnapshot.mockResolvedValue({ status: 'not-ready', readiness: null, result: null })
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
  })

  afterEach(() => alertSpy.mockRestore())

  it('P4: a new quick drill serves never-seen questions before seen ones', async () => {
    mockLastSeen = new Map()
    mockLastSeenOrEmpty.mockClear()
    mockSearchParams = { subtest: 'Mathematics', mode: 'quick' }
    mockQuestionRows = Array.from({ length: 30 }, (_, i) => ({
      questionId: `Q${i}`, subtest: 'Mathematics', questionText: `Question ${i}?`, options: JSON.stringify(['1', '2', '3', '4']),
      correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null,
    }))
    // Q0..Q14 were served before; Q15..Q29 never.
    mockLastSeen = new Map(Array.from({ length: 15 }, (_, i) => [`Q${i}`, 1000 + i]))
    render(<UpcatExam />)
    await waitFor(() => expect(mockSaveRun).toHaveBeenCalled(), { timeout: 10_000 })
    expect(mockLastSeenOrEmpty).toHaveBeenCalledWith(expect.anything(), 'upcat_questions', expect.arrayContaining(['Q0', 'Q29']))
    const ids = mockSaveRun.mock.calls[mockSaveRun.mock.calls.length - 1]![0].questionIds as string[]
    expect(ids).toHaveLength(15)
    expect(new Set(ids)).toEqual(new Set(Array.from({ length: 15 }, (_, i) => `Q${i + 15}`)))
    mockLastSeen = new Map()
  })

  it('P4: resuming a saved run never re-samples (no history lookup)', async () => {
    mockLastSeenOrEmpty.mockClear()
    mockSearchParams = { subtest: 'Mathematics', mode: 'quick' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]
    mockLoadRun.mockResolvedValue({ runKey: 'upcat:Mathematics:quick', questionIds: ['Q1'], answers: {}, idx: 0, endTime: Date.now() + 60_000 })
    render(<UpcatExam />)
    fireEvent.press(await screen.findByText('Resume where you left off'))
    expect(await screen.findByText('1+1?')).toBeTruthy()
    expect(mockLastSeenOrEmpty).not.toHaveBeenCalled()
  })

  it('writes a question_attempts row per question (with topic) on submit (Task D)', async () => {
    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: 'Arithmetic' },
      { questionId: 'Q2', subtest: 'Mathematics', questionText: '2+2?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 3, explanation: '', setId: null, setPosition: null, topic: 'Geometry' },
    ]

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())

    fireEvent.press(screen.getByText('2')) // correct (index 1)
    fireEvent.press(screen.getByText('Next'))

    await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
    fireEvent.press(screen.getByText('4')) // correct (index 3)

    await reviewAndConfirmSubmit()

    expect(mockRecordAttempts).toHaveBeenCalledTimes(1)
    const rows = mockRecordAttempts.mock.calls[0]![0] as any[]
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      sourceTable: 'upcat_questions', listingSlug: 'upcat', questionId: 'Q1',
      subtest: 'Mathematics', topic: 'Arithmetic', selectedIndex: 1, correctIndex: 1, correct: true,
    })
    expect(rows[1]).toMatchObject({
      sourceTable: 'upcat_questions', listingSlug: 'upcat', questionId: 'Q2',
      subtest: 'Mathematics', topic: 'Geometry', selectedIndex: 3, correctIndex: 3, correct: true,
    })

    // recordSession (the aggregate practice_sessions row) still fires alongside.
    // A single-subtest run is a drill (A1) — never counted as a full mock.
    expect(mockRecordSession).toHaveBeenCalledWith(
      expect.objectContaining({ listingSlug: 'upcat', subtest: 'Mathematics', score: 2, total: 2, kind: 'drill', attemptKey: rows[0].sessionKey }),
    )
  })

  it('the all-subtests full run is the only upcat route recorded as a mock (A1)', async () => {
    mockSearchParams = { subtest: 'all', mode: 'full' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]
    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('2'))
    await reviewAndConfirmSubmit()
    expect(mockRecordSession).toHaveBeenCalledWith(expect.objectContaining({ subtest: 'Mathematics', kind: 'mock' }))
  })

  it('records an incorrect attempt row when the selected answer is wrong', async () => {
    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())

    fireEvent.press(screen.getByText('1')) // wrong (correct is index 1)
    await reviewAndConfirmSubmit()

    const rows = mockRecordAttempts.mock.calls[0]![0] as any[]
    expect(rows[0]).toMatchObject({ selectedIndex: 0, correctIndex: 1, correct: false, topic: null })
  })

  it('finding #2: a rejected recordAttempts insert still reaches the results screen (telemetry is best-effort)', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    mockRecordAttempts.mockRejectedValueOnce(new Error('disk full'))

    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: 'Arithmetic' },
    ]

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('2'))

    await reviewAndConfirmSubmit()

    // Reached results despite the telemetry insert rejecting — not stranded
    // behind the double-submit guard.
    expect(screen.getByText('By skill')).toBeTruthy()
    expect(warnSpy).toHaveBeenCalledWith('[practice/upcat/[subtest]] recordAttempts failed:', expect.any(Error))

    warnSpy.mockRestore()
  })

  it('shows the Estimated Admission Score delta when the student was already ready before the session', async () => {
    mockLoadSnapshot
      .mockResolvedValueOnce({ status: 'ready', readiness: null, result: { point: 2.35, low: 2.15, high: 2.55 } }) // before
      .mockResolvedValueOnce({ status: 'ready', readiness: null, result: { point: 2.31, low: 2.11, high: 2.51 } }) // after

    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('2'))
    await reviewAndConfirmSubmit()

    expect(await screen.findByText('Estimated Admission Score 2.35 → 2.31, lower is better')).toBeTruthy()
  })

  it('shows no delta when the student was not ready before the session', async () => {
    mockLoadSnapshot
      .mockResolvedValueOnce({ status: 'not-ready', readiness: null, result: null }) // before
      .mockResolvedValueOnce({ status: 'ready', readiness: null, result: { point: 2.31, low: 2.11, high: 2.51 } }) // after

    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('2'))
    await reviewAndConfirmSubmit()

    expect(screen.queryByText(/Estimated Admission Score/)).toBeNull()
  })

  // ── Fix 2: last-question safety ────────────────────────────────────────────
  it('Fix 2: the sole/last question never submits directly — it opens a review sheet', async () => {
    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('2'))

    expect(screen.queryByText('Submit')).toBeNull()
    fireEvent.press(screen.getByText('Review'))

    expect(mockRecordAttempts).not.toHaveBeenCalled()
    expect(await screen.findByRole('button', { name: /submit (exam|drill)/i })).toBeTruthy()
  })

  // ── Fix 3: neutral results ──────────────────────────────────────────────────
  it('Fix 3: results never show pass/fail verdict copy, and "Review mistakes" leads', async () => {
    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('1')) // wrong
    await reviewAndConfirmSubmit()

    const tree = JSON.stringify(screen.toJSON()).toLowerCase()
    expect(tree).not.toContain('great work')
    expect(tree).not.toContain('keep practicing')
    // P4: one primary "Review N answers" and a tinted retake.
    expect(screen.getByText('Review 1 answer')).toBeTruthy()
    expect(screen.getByText('Retake drill')).toBeTruthy()
  })

  // ── Fix 1: leave-confirmation + persistence ────────────────────────────────
  it('Fix 1: guards leaving mid-exam and lets router.back() through once confirmed', async () => {
    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())

    expect(mockUsePreventLeave).toHaveBeenLastCalledWith(true, expect.any(Function))
    const onAttemptLeave = mockUsePreventLeave.mock.calls[mockUsePreventLeave.mock.calls.length - 1]![1] as () => void
    act(() => onAttemptLeave())

    expect(alertSpy).toHaveBeenCalledWith('Leave this drill?', 'Your answers are saved, and the clock stops until you come back.', expect.any(Array))
    const buttons = alertSpy.mock.calls[alertSpy.mock.calls.length - 1]![2] as { text: string; onPress?: () => void }[]
    await act(async () => { buttons.find(b => b.text === 'Leave')!.onPress!() })
    await waitFor(() => expect(mockRouterBack).toHaveBeenCalled())
  })

  it('Fix 1: persists answers/position as the student answers questions', async () => {
    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('2'))
    fireEvent.press(screen.getByRole('button', { name: 'Mark for review' }))

    await waitFor(() => expect(mockSaveRun).toHaveBeenCalled(), { timeout: 10_000 })
    const lastCall = mockSaveRun.mock.calls[mockSaveRun.mock.calls.length - 1]![0]
    expect(lastCall).toMatchObject({
      runKey: 'upcat:Mathematics:full',
      kind: 'upcat',
      answers: { 0: 1 },
      questionIds: ['Q1'],
      marked: [0],
    })
  })

  it('Fix 1: clears the saved run on submit', async () => {
    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('2'))
    await reviewAndConfirmSubmit()

    expect(mockClearRun).toHaveBeenCalledWith('upcat:Mathematics:full')
  })

  it('Fix 1: offers a resume prompt when a saved run exists, and restores it', async () => {
    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
      { questionId: 'Q2', subtest: 'Mathematics', questionText: '2+2?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 3, explanation: '', setId: null, setPosition: null, topic: null },
    ]
    mockLoadRun.mockResolvedValue({
      runKey: 'upcat:Mathematics:full', kind: 'upcat', slug: 'Mathematics', mode: 'full',
      questionIds: ['Q2', 'Q1'], sectionNames: ['Mathematics', 'Mathematics'],
      answers: { 0: 3 }, idx: 1, sectionIdx: 0, floorIdx: 0,
      endTime: Date.now() + 60_000, sectionEndTime: null, startedAt: Date.now(), updatedAt: Date.now(),
    })

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('Resume where you left off')).toBeTruthy())
    fireEvent.press(screen.getByText('Resume where you left off'))

    // Resumed straight into the saved position (idx 1 of [Q2, Q1] -> "1+1?").
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
  })

  // UX audit F13: leaving stops a drill's clock; a full mock's keeps running.
  it.each([
    ['a drill', { subtest: 'Mathematics' }, 'upcat:Mathematics:full', /the clock stopped when you left: 5 minutes left\.$/, 5 * 60_000],
    ['the full mock', { subtest: 'all' }, 'upcat:all:full', /the clock kept running: 3 minutes left\.$/, 3 * 60_000],
  ] as const)('F13: %s resumed two minutes later has the right time left', async (_name, params, runKey, copy, left) => {
    mockSearchParams = { ...params }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]
    const savedAt = Date.now() - 2 * 60_000
    mockLoadRun.mockResolvedValue({
      runKey, kind: 'upcat', slug: params.subtest, mode: 'full', questionIds: ['Q1'], sectionNames: ['Mathematics'],
      answers: {}, idx: 0, sectionIdx: 0, floorIdx: 0, endTime: savedAt + 5 * 60_000, sectionEndTime: null, startedAt: savedAt, updatedAt: savedAt,
    })
    render(<UpcatExam />)
    expect(await screen.findByText(copy)).toBeTruthy()
    fireEvent.press(screen.getByText('Resume where you left off'))
    await waitFor(() => expect(mockSaveRun).toHaveBeenCalled())
    const end = mockSaveRun.mock.calls.at(-1)![0].endTime
    expect(Math.abs(end - Date.now() - left)).toBeLessThan(5_000)
  })

  // Review finding #1 (HIGH): reorderByIds compacts away a vanished question —
  // answers/idx keyed by the ORIGINAL saved order must be remapped or they
  // land on the wrong question.
  it('restores answers onto the right questions when a question was removed from the pool since saving', async () => {
    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
      // Q2 has since been removed from the bank — only Q1 and Q3 remain.
      { questionId: 'Q3', subtest: 'Mathematics', questionText: '5+5?', options: JSON.stringify(['9', '10', '11', '12']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]
    mockLoadRun.mockResolvedValue({
      runKey: 'upcat:Mathematics:full', kind: 'upcat', slug: 'Mathematics', mode: 'full',
      questionIds: ['Q1', 'Q2', 'Q3'], sectionNames: ['Mathematics', 'Mathematics', 'Mathematics'],
      answers: { 0: 1, 1: 2, 2: 3 }, // Q1 -> '2', Q2 -> vanishes, Q3 -> '12'
      marked: [2], // Q3
      idx: 2, sectionIdx: 0, floorIdx: 0,
      endTime: Date.now() + 60_000, sectionEndTime: null, startedAt: Date.now(), updatedAt: Date.now(),
    })

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('Resume where you left off')).toBeTruthy())
    fireEvent.press(screen.getByText('Resume where you left off'))

    // idx 2 pointed at Q3; after compaction ([Q1, Q3]) Q3 sits at index 1.
    await waitFor(() => expect(screen.getByText('5+5?')).toBeTruthy())
    expect(screen.getByRole('radio', { name: '12', checked: true })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove review mark' })).toBeTruthy()

    fireEvent.press(screen.getByRole('button', { name: 'Previous question' }))
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    expect(screen.getByRole('radio', { name: '2', checked: true })).toBeTruthy()
  })

  // Review finding #2 (HIGH): submit() stays in phase 'exam' through its
  // awaits — a state change during that window would re-trigger the save
  // effect and resurrect the just-cleared run.
  it('never re-saves the run once submit has started, even if state changes mid-submit', async () => {
    let resolveAttempts!: () => void
    mockRecordAttempts.mockImplementationOnce(
      () => new Promise<void>(resolve => { resolveAttempts = () => resolve(undefined) }),
    )

    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('2'))

    fireEvent.press(screen.getByText('Review'))
    await pressSubmit(/submit (exam|drill)/i)
    const saveCallsAtSubmitStart = mockSaveRun.mock.calls.length
    expect(mockClearRun).toHaveBeenCalledWith('upcat:Mathematics:full')

    fireEvent.press(screen.getByRole('radio', { name: '1' })) // would flip the answer if not disabled
    expect(mockSaveRun.mock.calls.length).toBe(saveCallsAtSubmitStart)

    await act(async () => { resolveAttempts() })
    await waitFor(() => expect(screen.getByText('By skill')).toBeTruthy())
    expect(mockSaveRun.mock.calls.length).toBe(saveCallsAtSubmitStart)
  })

  it('Fix 1: "Start over" discards the saved run and builds a fresh sample', async () => {
    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]
    mockLoadRun.mockResolvedValue({
      runKey: 'upcat:Mathematics:full', kind: 'upcat', slug: 'Mathematics', mode: 'full',
      questionIds: ['Q1'], sectionNames: ['Mathematics'],
      answers: { 0: 2 }, idx: 0, sectionIdx: 0, floorIdx: 0,
      endTime: Date.now() + 60_000, sectionEndTime: null, startedAt: Date.now(), updatedAt: Date.now(),
    })

    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('Resume where you left off')).toBeTruthy())
    fireEvent.press(screen.getByText('Start over'))

    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    expect(mockClearRun).toHaveBeenCalledWith('upcat:Mathematics:full')
    // Fresh start — the previously-saved answer must not carry over.
    // (Redesign M3: the 30px QuestionNavigator strip is gone; the header's
    // "Question n of N" is the position readout now.)
    expect(screen.getByText('Question 1 of 1')).toBeTruthy()
    expect(screen.queryByRole('radio', { checked: true })).toBeNull()
  })

  // ── Redesign M3: the focus-mode frame shared with exam/[slug].tsx ──────────
  describe('focus-mode frame (redesign M3)', () => {
    const flat = (el: any) => Object.assign({}, ...[el.props.style].flat(Infinity).filter(Boolean))
    const TWO = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
      { questionId: 'Q2', subtest: 'Mathematics', questionText: '2+2?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 3, explanation: '', setId: null, setPosition: null, topic: null },
    ]
    async function start() {
      mockSearchParams = { subtest: 'Mathematics' }
      mockQuestionRows = TWO
      render(<UpcatExam />)
      await waitFor(() => expect(screen.getByText('Question 1 of 2')).toBeTruthy())
    }

    it('loads behind an announced skeleton, not a bare line of text', async () => {
      mockSearchParams = { subtest: 'Mathematics' }
      mockQuestionRows = TWO
      render(<UpcatExam />)
      expect(screen.getByLabelText('Loading drill')).toBeTruthy()
      expect(screen.queryByText(/Loading drill…/)).toBeNull()
      await waitFor(() => expect(screen.getByText('Question 1 of 2')).toBeTruthy())
    })

    it('says so on a page with one way back when the subtest has no questions', async () => {
      mockCanGoBack = false
      mockSearchParams = { subtest: 'Mathematics' }
      mockQuestionRows = []
      render(<UpcatExam />)
      expect(await screen.findByText('No questions for this subtest yet')).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: 'Back to UPCAT practice' }))
      expect(mockReplace).toHaveBeenCalledWith('/practice/upcat')
    })

    it('a full mock that arrives while the student waits starts on their tap, not by itself', async () => {
      const { invalidate } = require('../../../../services/queryCache')
      mockSearchParams = { subtest: 'all' }
      mockBank.mockResolvedValue({ size: 0, syncedAt: 0 })
      render(<UpcatExam />)
      expect(await screen.findByText('Getting the questions ready')).toBeTruthy()

      mockQuestionRows = TWO
      mockBank.mockResolvedValue({ size: 2, syncedAt: 1 })
      await act(async () => invalidate(''))
      expect(await screen.findByText('Your mock exam is ready')).toBeTruthy()
      expect(screen.queryByText('Question 1 of 2')).toBeNull()
      fireEvent.press(screen.getByRole('button', { name: 'Start' }))
      expect(await screen.findByText('Question 1 of 2')).toBeTruthy()
    })

    it('a failed question load offers a retry (not the "no questions" page), and Try again reloads', async () => {
      mockSearchParams = { subtest: 'Mathematics' }
      mockQuestionRows = TWO
      mockLoadRun.mockRejectedValueOnce(new Error('storage unavailable'))
      render(<UpcatExam />)
      expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy()
      expect(screen.getByText("Couldn't load the questions")).toBeTruthy()
      expect(screen.queryByText('No questions for this subtest yet')).toBeNull()
      expect(mockLoadRun).toHaveBeenCalledTimes(1)

      fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
      await waitFor(() => expect(screen.getByText('Question 1 of 2')).toBeTruthy())
      expect(mockLoadRun).toHaveBeenCalledTimes(2)
      expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
    })

    it('asks to resume on a titled page', async () => {
      mockSearchParams = { subtest: 'Mathematics' }
      mockQuestionRows = TWO
      mockLoadRun.mockResolvedValue({
        runKey: 'upcat:Mathematics:full', kind: 'upcat', slug: 'Mathematics', mode: 'full',
        questionIds: ['Q1'], sectionNames: ['Mathematics'], answers: {}, idx: 0, sectionIdx: 0, floorIdx: 0,
        endTime: Date.now() + 60_000, sectionEndTime: null, startedAt: Date.now(), updatedAt: Date.now(),
      })
      render(<UpcatExam />)
      expect(await screen.findByRole('header', { name: 'Resume where you left off?' })).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Resume where you left off' })).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Start over' })).toBeTruthy()
    })

    it('reads the time left as a named tabular timer with no glyph in the text', async () => {
      await start()
      expect(screen.getByLabelText(/^Time left: \d{2}:\d{2}$/)).toBeTruthy()
      const clock = screen.getByText(/\d{2}:\d{2}/)
      expect(String(clock.props.children)).toMatch(/^\d{1,2}:\d{2}$/)
      expect(flat(clock).fontVariant).toEqual(['tabular-nums'])
      expect(JSON.stringify(screen.toJSON())).not.toMatch(/⏱/)
    })

    it('has a 44pt, named Leave control', async () => {
      await start()
      const leave = screen.getByRole('button', { name: 'Leave drill' })
      expect(flat(leave).minWidth ?? flat(leave).width).toBeGreaterThanOrEqual(44)
    })

    it('on phones keeps the navigator in a sheet opened from the header (no 30px strip)', async () => {
      await start()
      expect(screen.queryByTestId('qnav')).toBeNull()
      expect(screen.queryByTestId('question-nav-panel')).toBeNull()
      fireEvent.press(screen.getByRole('button', { name: 'All questions' }))
      expect(await screen.findByText('Review your answers')).toBeTruthy()
    })

    it('on expanded widths shows the navigator as a side panel with 44pt cells and the current cell named', async () => {
      mockBp = 'expanded'
      await start()
      const panel = screen.getByTestId('question-nav-panel')
      expect(screen.queryByRole('button', { name: 'All questions' })).toBeNull()
      const cells = within(panel).getAllByLabelText(/^Question \d+, /)
      expect(cells).toHaveLength(2)
      for (const c of cells) {
        expect(flat(c).minWidth ?? flat(c).width).toBeGreaterThanOrEqual(44)
        expect(flat(c).minHeight ?? flat(c).height).toBeGreaterThanOrEqual(44)
      }
      expect(within(panel).getByLabelText('Question 1, unanswered, current question')).toBeTruthy()
      fireEvent.press(within(panel).getByLabelText('Question 2, unanswered'))
      await waitFor(() => expect(screen.getByText('Question 2 of 2')).toBeTruthy())
    })

    it('caps the reading column at 720 and puts the options directly under the question', async () => {
      mockBp = 'expanded'
      await start()
      const col = screen.getByTestId('runner-reading-column')
      expect(flat(col).maxWidth).toBeLessThanOrEqual(720)
      expect(within(col).getByRole('radio', { name: '4' })).toBeTruthy()
    })

    it('keeps Previous / Skip-or-Next inside the capped column, not stretched across the window', async () => {
      mockBp = 'expanded'
      await start()
      const footer = screen.getByTestId('runner-footer')
      expect(flat(footer).maxWidth).toBeLessThanOrEqual(720)
      // iOS redesign P4: Previous (glass circle) · the one primary (Skip until answered, then Next).
      expect(within(footer).getByRole('button', { name: 'Skip' })).toBeTruthy()
      expect(within(footer).getByRole('button', { name: 'Previous question' })).toBeTruthy()
      expect(within(footer).queryByRole('button', { name: 'All questions' })).toBeNull() // the side panel is on screen
    })

    it('shows results on a titled page with a neutral score', async () => {
      await start()
      fireEvent.press(screen.getByRole('button', { name: 'All questions' }))
      fireEvent.press(await screen.findByRole('button', { name: /submit (exam|drill)/i }))
      const buttons = alertSpy.mock.calls[alertSpy.mock.calls.length - 1]![2] as { text: string; onPress?: () => void }[]
      await act(async () => { buttons.find(b => b.text === 'Submit')!.onPress!() })
      expect(await screen.findByRole('header', { name: 'Practice complete.' })).toBeTruthy()
      expect(screen.getByTestId('screen-scroll')).toBeTruthy()
      // Lands on the real Mock exams list, not the /practice/upcat redirect to a prestart.
      fireEvent.press(screen.getByRole('button', { name: 'Back to mock exams' }))
      expect(mockReplace).toHaveBeenCalledWith('/practice/exam')
    })
  })
  describe('free limits (P3 Full Access)', () => {
    // A cap only ever shows to a free student with the paywall on.
    beforeEach(() => { Object.assign(mockPremium, { enabled: true, unlimited: false }) })
    const q = (n: number) => ({
      questionId: `Q${n}`, subtest: 'Mathematics', questionText: `${n}+${n}?`, options: JSON.stringify(['1', '2', '3', '4']),
      correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null,
    })

    it('stops at the daily cap with a friendly card linking to /upgrade', async () => {
      mockSearchParams = { subtest: 'Mathematics', mode: 'quick' }
      mockQuestionRows = [q(1), q(2)]
      mockGate.allowance = 0
      render(<UpcatExam />)
      expect(await screen.findByText("Your 30 free questions for today are used or held in an unfinished run. Finish that run, come back tomorrow, or unlock unlimited practice.")).toBeTruthy()
      expect(screen.queryByText('1+1?')).toBeNull()
      fireEvent.press(screen.getByRole('button', { name: 'Unlock Full Access' }))
      expect(mockPush).toHaveBeenCalledWith('/upgrade?from=practice_cap')
    })

    it('leaves the cap and starts the run once Full Access arrives', async () => {
      mockSearchParams = { subtest: 'Mathematics', mode: 'quick' }
      mockQuestionRows = [q(1), q(2)]
      mockGate.allowance = 0
      const { rerender } = render(<UpcatExam />)
      expect(await screen.findByText(/free questions for today/)).toBeTruthy()
      mockGate.allowance = Infinity
      Object.assign(mockPremium, { isPremium: true, unlimited: true })
      await act(async () => { rerender(<UpcatExam />) })
      await waitFor(() => expect(screen.getByText(/Question 1 of 2/)).toBeTruthy())
      expect(screen.queryByText(/free questions for today/)).toBeNull()
    })

    it('never cuts a reading passage set in half at the daily cap', async () => {
      mockSearchParams = { subtest: 'Reading Comprehension', mode: 'quick' }
      const r = (n: number, setId: string | null, setPosition: number | null) => ({
        ...q(n), subtest: 'Reading Comprehension', setId, setPosition,
      })
      mockQuestionRows = [r(1, 'S1', 1), r(2, 'S1', 2), r(3, 'S1', 3)]
      mockPassageRows = [{ setId: 'S1', subtest: 'Reading Comprehension', passageText: 'A passage.' }]
      mockGate.allowance = 2
      render(<UpcatExam />)
      await waitFor(() => expect(screen.getByText(/Question 1 of 3/)).toBeTruthy())
    })

    it("serves only what is left of today's free questions", async () => {
      mockSearchParams = { subtest: 'Mathematics', mode: 'quick' }
      mockQuestionRows = [q(1), q(2), q(3)]
      mockGate.allowance = 1
      render(<UpcatExam />)
      await waitFor(() => expect(screen.getByText(/Question 1 of 1/)).toBeTruthy())
    })

    it('the full four-subtest mock is gated as a full mock, not as practice', async () => {
      mockSearchParams = { subtest: 'all', mode: 'full' }
      mockQuestionRows = [q(1)]
      mockGate.allowance = 0
      mockGate.fullMockAllowed = false
      render(<UpcatExam />)
      expect(await screen.findByText(/used or still in progress/i)).toBeTruthy()
    })

    it('a saved run can always be resumed', async () => {
      mockSearchParams = { subtest: 'Mathematics' }
      mockQuestionRows = [q(1), q(2)]
      mockGate.allowance = 0
      mockLoadRun.mockResolvedValue({
        runKey: 'upcat:Mathematics:full', kind: 'upcat', slug: 'Mathematics', mode: 'full',
        questionIds: ['Q1', 'Q2'], sectionNames: ['Mathematics', 'Mathematics'],
        answers: {}, idx: 0, sectionIdx: 0, floorIdx: 0,
        endTime: Date.now() + 60_000, sectionEndTime: null, startedAt: Date.now(), updatedAt: Date.now(),
      })
      render(<UpcatExam />)
      fireEvent.press(await screen.findByText('Resume where you left off'))
      await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    })
  })

  // ── Runner reducer follow-up: a failed submit never loses the run ─────────
  describe('failed / double submit', () => {
    const Q1 = { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null }

    it('a timer submit that throws keeps the saved run, does not retry every second, and a tap retries', async () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
      const rowsSpy = jest.spyOn(require('../../../../utils/attemptRows'), 'buildAttemptRows')
        .mockImplementationOnce(() => { throw new Error('boom') })
      try {
        mockSearchParams = { subtest: 'Mathematics' }
        mockQuestionRows = [Q1]
        mockLoadRun.mockResolvedValue({
          runKey: 'upcat:Mathematics:full', kind: 'upcat', slug: 'Mathematics', mode: 'full',
          questionIds: ['Q1'], sectionNames: ['Mathematics'], answers: { 0: 1 }, idx: 0, sectionIdx: 0, floorIdx: 0,
          endTime: Date.now() + 1200, sectionEndTime: null, startedAt: Date.now(), updatedAt: Date.now(),
        })
        render(<UpcatExam />)
        fireEvent.press(await screen.findByText('Resume where you left off'))
        await waitFor(() => expect(warnSpy).toHaveBeenCalledWith('[practice/upcat/[subtest]] submit failed:', expect.any(Error)), { timeout: 5000 })

        expect(mockClearRun).not.toHaveBeenCalled()
        await act(async () => { await new Promise(r => setTimeout(r, 2500)) })
        expect(rowsSpy).toHaveBeenCalledTimes(1) // no submit loop at 00:00
        expect(mockClearRun).not.toHaveBeenCalled()
        expect(screen.getByText('1+1?')).toBeTruthy()

        await reviewAndConfirmSubmit()
        await waitFor(() => expect(screen.getByText('Practice complete.')).toBeTruthy())
        expect(mockClearRun).toHaveBeenCalledWith('upcat:Mathematics:full')
      } finally {
        rowsSpy.mockRestore()
        warnSpy.mockRestore()
      }
    }, 15_000)

    it('a second submit while the first is in flight is ignored', async () => {
      mockSearchParams = { subtest: 'Mathematics' }
      mockQuestionRows = [Q1]
      render(<UpcatExam />)
      await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
      fireEvent.press(screen.getByText('2'))
      fireEvent.press(screen.getByText('Review'))
      await pressSubmit(/submit (exam|drill)/i, 2)
      await waitFor(() => expect(screen.getByText('Practice complete.')).toBeTruthy())
      expect(mockRecordAttempts).toHaveBeenCalledTimes(1)
    })
  })

  // ── A saved run whose time ran out, and the sitting's start time ──────────
  describe('stale runs and startedAt', () => {
    const mk = (id: string, subtest: string, correctIndex = 1) => ({
      questionId: id, subtest, questionText: `${id}?`, options: JSON.stringify(['1', '2', '3', '4']),
      correctIndex, explanation: '', setId: null, setPosition: null, topic: null,
    })
    const saved = (over: object = {}) => ({
      runKey: 'upcat:all:full', kind: 'upcat', slug: 'all', mode: 'full',
      questionIds: ['M1', 'M2', 'S1', 'S2'], sectionNames: ['Mathematics', 'Mathematics', 'Science', 'Science'],
      answers: { 0: 1 }, idx: 1, sectionIdx: 0, floorIdx: 0,
      endTime: Date.now() - 3_600_000, sectionEndTime: null, startedAt: 424242, updatedAt: Date.now() - 3_600_000, ...over,
    })
    const open = async (run: object | null) => {
      mockSearchParams = { subtest: 'all', mode: 'full' }
      mockQuestionRows = [mk('M1', 'Mathematics'), mk('M2', 'Mathematics'), mk('S1', 'Science'), mk('S2', 'Science')]
      mockLoadRun.mockResolvedValue(run)
      render(<UpcatExam />)
    }
    const lastRun = () => mockSaveRun.mock.calls[mockSaveRun.mock.calls.length - 1]![0]

    it('offers Submit / Discard instead of Resume, and never auto-submits', async () => {
      await open(saved())
      expect(await screen.findByText('Submit what I answered')).toBeTruthy()
      expect(within(screen.getByTestId('screen-footer')).getByText('Discard')).toBeTruthy()
      expect(screen.queryByText('Resume where you left off')).toBeNull()
      expect(mockRecordAttempts).not.toHaveBeenCalled()
    })

    it('Submit writes only reached questions, once, under the saved start; results agree', async () => {
      await open(saved())
      fireEvent.press(await screen.findByText('Submit what I answered'))
      expect(await screen.findByText('Practice complete.')).toBeTruthy()
      expect(mockRecordAttempts).toHaveBeenCalledTimes(1)
      const rows = mockRecordAttempts.mock.calls[0]![0] as any[]
      expect(rows.map(r => [r.questionId, r.selectedIndex, r.sessionKey])).toEqual([['M1', 1, 424242], ['M2', null, 424242]])
      expect(mockRecordSession).toHaveBeenCalledTimes(1) // Science was never reached
      expect(mockRecordSession).toHaveBeenCalledWith(expect.objectContaining({
        subtest: 'Mathematics', score: 1, total: 2, startTime: 424242, attemptKey: 424242,
      }))
      expect(screen.getByText('1 of 2 correct')).toBeTruthy()
      expect(screen.queryByLabelText('Science score')).toBeNull()
      expect(screen.getByText('Review 1 answer')).toBeTruthy()
      expect(screen.getByText('Questions you never reached are not counted.')).toBeTruthy()
    })

    it('the review lists only the questions the score counts, under their own numbers', async () => {
      // M1 answered, then S1 (the third) opened from the question list and answered; M2 and S2 never seen.
      await open(saved({ answers: { 0: 1, 2: 0 }, idx: 0 }))
      fireEvent.press(await screen.findByText('Submit what I answered'))
      expect(await screen.findByText('Practice complete.')).toBeTruthy()
      expect(screen.getByLabelText('Score: 50%, 1 of 2 correct. Mathematics: 1 of 1, Science: 0 of 1')).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: 'Review 1 answer' }))
      expect(await screen.findByText(/^Q1\. M1\?/)).toBeTruthy()
      expect(await screen.findByText(/^Q3\. S1\?/)).toBeTruthy()
      expect(screen.queryByText(/M2\?/)).toBeNull()
      expect(screen.queryByText(/S2\?/)).toBeNull()
      expect(screen.getByText(/Not quite\. The answer is B\./)).toBeTruthy()
    })

    it('a failed stale submit is not retried by the timer', async () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
      const rowsSpy = jest.spyOn(require('../../../../utils/attemptRows'), 'buildAttemptRows')
        .mockImplementationOnce(() => { throw new Error('boom') })
      try {
        await open(saved())
        fireEvent.press(await screen.findByText('Submit what I answered'))
        await waitFor(() => expect(rowsSpy).toHaveBeenCalledTimes(1))
        await act(async () => { await new Promise(r => setTimeout(r, 1500)) })
        expect(rowsSpy).toHaveBeenCalledTimes(1)
        expect(mockClearRun).not.toHaveBeenCalled()
      } finally {
        rowsSpy.mockRestore()
        warnSpy.mockRestore()
      }
    })

    it('an empty stale run counts only the position it was on, like the diagnostic', async () => {
      await open(saved({ answers: {}, idx: 0 }))
      fireEvent.press(await screen.findByText('Submit what I answered'))
      expect(await screen.findByText('Practice complete.')).toBeTruthy()
      expect((mockRecordAttempts.mock.calls[0]![0] as any[]).map(r => r.questionId)).toEqual(['M1'])
    })

    it('Discard clears the run and starts a fresh sitting with its own start time', async () => {
      await open(saved())
      fireEvent.press(await screen.findByText('Discard'))
      await waitFor(() => expect(mockSaveRun).toHaveBeenCalled())
      expect(mockClearRun).toHaveBeenCalledWith('upcat:all:full')
      expect(lastRun().startedAt).toBeGreaterThan(424242)
      expect(mockRecordAttempts).not.toHaveBeenCalled()
    })

    it('resuming a live run keeps its start time', async () => {
      await open(saved({ endTime: Date.now() + 600_000 }))
      fireEvent.press(await screen.findByText('Resume where you left off'))
      await waitFor(() => expect(mockSaveRun).toHaveBeenCalled())
      expect(lastRun().startedAt).toBe(424242)
    })

    it('Start over gets a start time later than mount', async () => {
      await open(saved({ endTime: Date.now() + 600_000 }))
      const button = await screen.findByText('Start over')
      await act(async () => { await new Promise(r => setTimeout(r, 30)) })
      const t0 = Date.now()
      fireEvent.press(button)
      await waitFor(() => expect(mockSaveRun).toHaveBeenCalled())
      expect(lastRun().startedAt).toBeGreaterThanOrEqual(t0)
    })

    it('an early submit of a live run does not record the unreached questions', async () => {
      await open(null)
      await waitFor(() => expect(screen.getByText('M1?')).toBeTruthy())
      fireEvent.press(screen.getByText('2'))
      fireEvent.press(screen.getByRole('button', { name: 'All questions' }))
      fireEvent.press(await screen.findByRole('button', { name: /submit (exam|drill)/i }))
      const buttons = alertSpy.mock.calls[alertSpy.mock.calls.length - 1]![2] as { text: string; onPress?: () => void }[]
      await act(async () => { buttons.find(b => b.text === 'Submit')!.onPress!() })
      expect((mockRecordAttempts.mock.calls[0]![0] as any[]).map(r => r.questionId)).toEqual(['M1'])
    })
  })

  it('Leave with nothing to go back to confirms, then goes to the home route', async () => {
    mockCanGoBack = false
    mockSearchParams = { subtest: 'Mathematics' }
    mockQuestionRows = [
      { questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?', options: JSON.stringify(['1', '2', '3', '4']), correctIndex: 1, explanation: '', setId: null, setPosition: null, topic: null },
    ]
    render(<UpcatExam />)
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByRole('button', { name: 'Leave drill' }))
    expect(alertSpy).toHaveBeenCalledWith('Leave this drill?', 'Your answers are saved, and the clock stops until you come back.', expect.any(Array))
    expect(mockReplace).not.toHaveBeenCalled()
    const buttons = alertSpy.mock.calls[alertSpy.mock.calls.length - 1]![2] as { text: string; onPress?: () => void }[]
    await act(async () => { buttons.find(b => b.text === 'Leave')!.onPress!() })
    expect(mockReplace).toHaveBeenCalledTimes(1)
    expect(mockReplace).toHaveBeenCalledWith('/practice/exam')
    expect(mockRouterBack).not.toHaveBeenCalled()
  })

  // ── F14: answers as you go ────────────────────────────────────────────────
  describe('answers as you go', () => {
    const q = (n: number, correctIndex: number) => ({
      questionId: `Q${n}`, subtest: 'Mathematics', questionText: `Question ${n}?`, options: JSON.stringify(['w', 'x', 'y', 'z']),
      correctIndex, explanation: `Because ${n}.`, setId: null, setPosition: null, topic: null,
    })
    beforeEach(() => {
      mockAnswerStyle = 'as-you-go'
      mockSearchParams = { subtest: 'Mathematics', mode: 'full' }
      mockQuestionRows = [q(1, 1), q(2, 2)]
    })
    const lastSave = () => mockSaveRun.mock.calls[mockSaveRun.mock.calls.length - 1]![0]

    it('checks a pick, shows why, locks it, and finishes without a second prompt', async () => {
      render(<UpcatExam />)
      await screen.findByText('Question 1?')
      expect(screen.queryByRole('timer')).toBeNull()
      expect(screen.queryByText('Because 1.')).toBeNull()

      fireEvent.press(screen.getByText('w'))
      fireEvent.press(screen.getByText('x')) // still free to change before Check
      fireEvent.press(screen.getByRole('button', { name: 'Check my answer' }))
      expect(screen.getByText('Correct.')).toBeTruthy()
      expect(screen.getByText('Because 1.')).toBeTruthy()
      fireEvent.press(screen.getByText('y'))
      expect(lastSave()).toMatchObject({ answers: { 0: 1 }, checked: [0] })

      fireEvent.press(screen.getByText('Next'))
      await screen.findByText('Question 2?')
      expect(screen.queryByText('Because 2.')).toBeNull()
      fireEvent.press(screen.getByText('w'))
      fireEvent.press(screen.getByRole('button', { name: 'Check my answer' }))
      expect(screen.getByText('Not quite. The answer is C. Here’s why…')).toBeTruthy()

      await act(async () => { fireEvent.press(screen.getByText('Finish')) })
      expect(await screen.findByText('Practice complete.')).toBeTruthy()
      expect(alertSpy).not.toHaveBeenCalled()
      expect(mockRecordSession).toHaveBeenCalledWith(expect.objectContaining({ score: 1, total: 2, kind: 'drill' }))
      const { activeMs } = (mockRecordSession.mock.calls as any[])[0][0]
      expect(activeMs).toBeGreaterThanOrEqual(0)
      expect(activeMs).toBeLessThan(60_000)
    })

    it('Finish with a question left out opens the question list first', async () => {
      render(<UpcatExam />)
      await screen.findByText('Question 1?')
      fireEvent.press(screen.getByText('Skip'))
      await screen.findByText('Question 2?')
      fireEvent.press(screen.getByText('y'))
      fireEvent.press(screen.getByRole('button', { name: 'Check my answer' }))
      fireEvent.press(screen.getByText('Finish'))
      expect(await screen.findByText(/1 unanswered/)).toBeTruthy()
      expect(mockRecordAttempts).not.toHaveBeenCalled()
    })

    it('resumes with checked questions still checked, and says there is no clock', async () => {
      const now = Date.now()
      mockLoadRun.mockResolvedValue({
        runKey: 'upcat:Mathematics:full', questionIds: ['Q1', 'Q2'], answers: { 0: 0 }, checked: [0], idx: 0,
        endTime: now + 3_600_000, startedAt: now - 1000, updatedAt: now,
      })
      render(<UpcatExam />)
      expect(await screen.findByText('Your answers are saved, and there is no clock.')).toBeTruthy()
      fireEvent.press(screen.getByText('Resume where you left off'))
      expect(await screen.findByText('Not quite. The answer is B. Here’s why…')).toBeTruthy()
      expect(screen.queryByRole('timer')).toBeNull()
    })

    it('Start over records the answers already checked, then deals a new drill', async () => {
      const now = Date.now()
      mockLoadRun.mockResolvedValue({
        runKey: 'upcat:Mathematics:full', questionIds: ['Q1', 'Q2'], answers: { 0: 1, 1: 0 }, checked: [0], idx: 1,
        endTime: now + 86_300_000, startedAt: 777, updatedAt: now,
      })
      render(<UpcatExam />)
      const again = await screen.findByText('Start over')
      await act(async () => { fireEvent.press(again) })
      expect(await screen.findByText('Question 1?')).toBeTruthy()
      const rows = mockRecordAttempts.mock.calls[0]![0] as any[]
      expect(rows).toHaveLength(1) // the unchecked pick was never explained
      expect(rows[0]).toMatchObject({ sessionKey: 777, questionId: 'Q1', selectedIndex: 1, correct: true, elapsedMs: 0 })
      expect(mockRecordSession).toHaveBeenCalledWith(expect.objectContaining({ score: 1, total: 1, kind: 'drill', attemptKey: 777 }))
      expect(mockClearRun).toHaveBeenCalledWith('upcat:Mathematics:full')
      expect(screen.queryByText('Correct.')).toBeNull()
    })

    it('reading a checked question again after a resume is not answering time', async () => {
      const now = Date.now()
      mockLoadRun.mockResolvedValue({
        runKey: 'upcat:Mathematics:full', questionIds: ['Q1', 'Q2'], answers: { 0: 1, 1: 2 }, checked: [0, 1], idx: 1,
        endTime: now + 86_300_000, startedAt: 777, updatedAt: now,
      })
      render(<UpcatExam />)
      fireEvent.press(await screen.findByText('Resume where you left off'))
      await screen.findByText('Question 2?')
      const later = jest.spyOn(Date, 'now').mockReturnValue(now + 120_000)
      await act(async () => { fireEvent.press(screen.getByText('Finish')) })
      later.mockRestore()
      expect((mockRecordAttempts.mock.calls[0]![0] as any[]).map(r => r.elapsedMs)).toEqual([0, 0])
    })

    it('a run saved in exam style resumes on its clock whatever the choice is now', async () => {
      const now = Date.now()
      mockLoadRun.mockResolvedValue({
        runKey: 'upcat:Mathematics:full', questionIds: ['Q1', 'Q2'], answers: { 0: 0 }, checked: null, idx: 0,
        endTime: now + 60_000, startedAt: now - 1000, updatedAt: now,
      })
      render(<UpcatExam />)
      fireEvent.press(await screen.findByText('Resume where you left off'))
      expect(await screen.findByRole('timer')).toBeTruthy()
      expect(screen.queryByText('Check')).toBeNull()
    })

    it('the full mock ignores the choice', async () => {
      mockSearchParams = { subtest: 'all', mode: 'full' }
      render(<UpcatExam />)
      await screen.findByText('Question 1?')
      expect(screen.getByRole('timer')).toBeTruthy()
      fireEvent.press(screen.getByText('x'))
      expect(screen.queryByText('Check')).toBeNull()
      expect(screen.getByText('Next')).toBeTruthy()
    })
  })
})
