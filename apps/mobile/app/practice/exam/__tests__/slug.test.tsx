import React from 'react'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react-native'
import { pressSubmit, reviewAndSubmit } from '../../../../test-utils/submitRun'
import { Alert } from 'react-native'
import { primaryActions } from '../../../../test-utils/primaryActions'
import BlueprintExam from '../[slug]'
import type { ExamBlueprint } from '../../../../services/examBlueprints'
import type { RawUpcatQuestion } from '../../../../utils/upcatExam'

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

let mockSearchParams: { slug?: string; resume?: string } = {}
const mockRouterBack = jest.fn()

const mockRouterPush = jest.fn()
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockRouterPush(...a), replace: () => {}, back: (...a: unknown[]) => mockRouterBack(...a), canGoBack: () => true },
  useLocalSearchParams: () => mockSearchParams,
}))

// P3 Full Access: default no limit (paywall flag off) so every existing test is unchanged.
const mockGate = { fullMockAllowed: true }
const mockFullMockAllowedNow = jest.fn(async (..._a: unknown[]) => mockGate.fullMockAllowed)
jest.mock('../../../../services/premiumGate', () => ({
  fullMockAllowedNow: (...a: unknown[]) => mockFullMockAllowedNow(...a),
  practiceAllowanceNow: jest.fn(async () => Infinity),
}))

// The live premium state (default: flag off, no limit). Tests flip it and rerender.
const mockPremium = { enabled: false, isPremium: false, unlimited: true, loading: false }
jest.mock('../../../../hooks/usePremium', () => ({ usePremium: () => ({ ...mockPremium, refresh: async () => mockPremium.isPremium }) }))

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}))


jest.mock('../../../../services/questionReports', () => ({
  submitQuestionReport: jest.fn().mockResolvedValue(undefined),
}))

// A single stable `db` object — loadExam's effect depends on [db, slug], so a
// fresh literal per useDb() call would refire the load on every re-render.
jest.mock('../../../../hooks/useDb', () => {
  const db = {}
  return { useDb: () => db }
})

const mockRecordSession = jest.fn(() => Promise.resolve())
jest.mock('../../../../hooks/useRecordSession', () => ({
  useRecordSession: () => ({ recordSession: mockRecordSession }),
}))

const mockRecordAttempts = jest.fn().mockResolvedValue(undefined)
jest.mock('../../../../hooks/useRecordAttempts', () => ({
  useRecordAttempts: () => ({ recordAttempts: mockRecordAttempts }),
}))

// Post-session Estimated Admission Score delta (Task 5) — only wired for the
// 'upcat' blueprint slug. Mocked the same way as subtest.test.tsx so this file
// doesn't need to simulate the settings/attempts/cutoffs query chain.
const mockLoadSnapshot = jest.fn()
jest.mock('../../../../hooks/useAdmissionEstimate', () => ({
  loadAdmissionEstimateSnapshot: (...args: unknown[]) => mockLoadSnapshot(...args),
}))

// P4 unseen-first sampling: the student's last-seen map (default: nothing seen).
let mockLastSeen = new Map<string, number>()
const mockLastSeenOrEmpty = jest.fn(async (..._a: unknown[]) => mockLastSeen)
jest.mock('../../../../services/questionHistory', () => ({
  lastSeenOrEmpty: (...a: unknown[]) => mockLastSeenOrEmpty(...a),
}))

const mockGetExamBlueprint = jest.fn()
const mockGetQuestionsByCategory = jest.fn()
const mockGetAllPassages = jest.fn()
const mockGetTargetCourseClusters = jest.fn()
jest.mock('../../../../services/examBlueprints', () => ({
  getExamBlueprint: (...a: unknown[]) => mockGetExamBlueprint(...a),
  getQuestionsByCategory: (...a: unknown[]) => mockGetQuestionsByCategory(...a),
  getAllPassages: (...a: unknown[]) => mockGetAllPassages(...a),
  getTargetCourseClusters: (...a: unknown[]) => mockGetTargetCourseClusters(...a),
}))

// Fix 1 — leave-confirmation + resume persistence. Both are exercised for
// real (behaviorally) in their own unit tests (hooks/__tests__/usePreventLeave.test.ts,
// services/__tests__/examRuns.test.ts, utils/__tests__/examRunPersistence.test.ts);
// here we only need to observe how the screen calls them.
const mockUsePreventLeave = jest.fn()
jest.mock('../../../../hooks/usePreventLeave', () => ({
  usePreventLeave: (...a: unknown[]) => mockUsePreventLeave(...a),
}))

const mockSaveRun = jest.fn().mockResolvedValue(undefined)
const mockLoadRun = jest.fn().mockResolvedValue(null)
const mockClearRun = jest.fn().mockResolvedValue(undefined)
jest.mock('../../../../hooks/useExamRunPersistence', () => ({
  useExamRunPersistence: () => ({ saveRun: mockSaveRun, loadRun: mockLoadRun, clearRun: mockClearRun }),
}))

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const BLUEPRINT: ExamBlueprint = {
  slug: 'test-mock', name: 'Test Mock', acronym: 'TM', totalItems: 2, totalTimeMinutes: 30,
  hasGuessingPenalty: false, guessingPenalty: 0.25, sectionBlocked: false,
  scoringNote: '', mechanicsNote: '',
  sections: [{ id: 'sec1', name: 'Math', skillCategory: 'quant', itemCount: 2, timeMinutes: 30, requiresSpatialLogic: false, displayOrder: 0 }],
  courseNotes: [],
}

const Q1: RawUpcatQuestion = {
  questionId: 'Q1', subtest: 'Mathematics', questionText: '1+1?',
  options: ['1', '2', '3', '4'], correctIndex: 1, explanation: '',
  setId: null, setPosition: null, mainSubject: 'Math', topic: 'Arithmetic',
}
const Q2: RawUpcatQuestion = {
  questionId: 'Q2', subtest: 'Mathematics', questionText: '2+2?',
  options: ['1', '2', '3', '4'], correctIndex: 3, explanation: '',
  setId: null, setPosition: null, mainSubject: 'Math', topic: 'Geometry',
}
const Q3: RawUpcatQuestion = {
  questionId: 'Q3', subtest: 'Mathematics', questionText: '5+5?',
  options: ['9', '10', '11', '12'], correctIndex: 1, explanation: '',
  setId: null, setPosition: null, mainSubject: 'Math', topic: 'Arithmetic',
}

/** Fix 2: the last question opens a review sheet instead of submitting
 *  directly — drives that flow through to an actual submit() call, the same
 *  way a student who taps through the confirmation would. */
const reviewAndConfirmSubmit = () => reviewAndSubmit(/submit (exam|sprint)/i)

describe('BlueprintExam', () => {
  let randomSpy: jest.SpyInstance
  let alertSpy: jest.SpyInstance

  beforeEach(() => {
    jest.useRealTimers()
    mockRecordSession.mockClear()
    mockRecordAttempts.mockClear()
    mockRouterBack.mockClear()
    mockUsePreventLeave.mockClear()
    mockSaveRun.mockClear()
    mockLoadRun.mockClear().mockResolvedValue(null)
    mockClearRun.mockClear()
    mockSearchParams = { slug: 'test-mock' }
    mockGate.fullMockAllowed = true
    mockFullMockAllowedNow.mockClear()
    Object.assign(mockPremium, { enabled: false, isPremium: false, unlimited: true, loading: false })
    mockRouterPush.mockClear()

    mockGetExamBlueprint.mockResolvedValue(BLUEPRINT)
    mockGetQuestionsByCategory.mockResolvedValue(new Map([['quant', [Q1, Q2]]]))
    mockGetAllPassages.mockResolvedValue([])
    mockGetTargetCourseClusters.mockResolvedValue([])
    mockLoadSnapshot.mockReset()
    mockLoadSnapshot.mockResolvedValue({ status: 'not-ready', readiness: null, result: null })
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {})

    // buildBlueprintExam shuffles its section pool (utils/examBuilder.ts). Pin
    // Math.random so the 2-item pool always reverses to [Q2, Q1] — makes the
    // resulting flat question order deterministic for these assertions.
    randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0)
  })

  afterEach(() => {
    randomSpy.mockRestore()
    alertSpy.mockRestore()
  })

  it('writes a question_attempts row per question, tagged with the canonical subtest of the question, on submit (Task D)', async () => {
    render(<BlueprintExam />)

    // Prestart screen loads first.
    await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
    fireEvent.press(screen.getByText('Full Mock'))

    // Deterministic shuffle -> flat order is [Q2, Q1].
    await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
    fireEvent.press(screen.getByText('4')) // Q2 correct (index 3)
    fireEvent.press(screen.getByText('Next'))

    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('2')) // Q1 correct (index 1)

    await reviewAndConfirmSubmit()

    expect(mockRecordAttempts).toHaveBeenCalledTimes(1)
    const rows = mockRecordAttempts.mock.calls[0]![0] as any[]
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      sourceTable: 'upcat_questions', listingSlug: 'test-mock', questionId: 'Q2',
      subtest: 'Mathematics', topic: 'Geometry', selectedIndex: 3, correctIndex: 3, correct: true,
    })
    expect(rows[1]).toMatchObject({
      sourceTable: 'upcat_questions', listingSlug: 'test-mock', questionId: 'Q1',
      subtest: 'Mathematics', topic: 'Arithmetic', selectedIndex: 1, correctIndex: 1, correct: true,
    })
    expect(typeof rows[0].sessionKey).toBe('number')
    expect(rows[0].sessionKey).toBe(rows[1].sessionKey) // one run = one sessionKey

    expect(mockRecordSession).toHaveBeenCalledWith(
      expect.objectContaining({
        listingSlug: 'test-mock', subtest: 'Mathematics', score: 2, total: 2,
        kind: 'mock', attemptKey: rows[0].sessionKey,
      }),
    )
  })

  // A2: a section's display name (e.g. 'Language Proficiency (English &
  // Filipino)') matches no readiness/estimator label — rows are persisted under
  // the question's own subtest, while the results screen keeps the display name.
  it('persists the canonical subtest, not the section display name', async () => {
    mockGetExamBlueprint.mockResolvedValue({
      ...BLUEPRINT,
      sections: [{ ...BLUEPRINT.sections[0]!, name: 'Language Proficiency (English & Filipino)' }],
    })
    mockGetQuestionsByCategory.mockResolvedValue(new Map([['quant', [
      { ...Q1, subtest: 'Language Proficiency' }, { ...Q2, subtest: 'Language Proficiency' },
    ]]]))
    render(<BlueprintExam />)
    await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
    fireEvent.press(screen.getByText('Full Mock'))
    await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))
    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('2'))
    await reviewAndConfirmSubmit()

    const rows = mockRecordAttempts.mock.calls[0]![0] as any[]
    expect(rows.every(r => r.subtest === 'Language Proficiency')).toBe(true)
    expect(mockRecordSession).toHaveBeenCalledWith(expect.objectContaining({ subtest: 'Language Proficiency' }))
    // The in-memory results UI still names the section.
    expect(screen.getAllByText('Language Proficiency (English & Filipino)', { exact: false }).length).toBeGreaterThan(0)
  })

  it('P4: a new full mock and a new Study Sprint serve never-seen questions first', async () => {
    mockGetQuestionsByCategory.mockResolvedValue(new Map([['quant', [Q1, Q2, Q3]]]))
    mockLastSeen = new Map([['Q1', 1000]]) // Q1 served before; Q2, Q3 never
    mockLastSeenOrEmpty.mockClear()
    render(<BlueprintExam />)
    await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
    expect(mockLastSeenOrEmpty).toHaveBeenCalledWith(expect.anything(), 'upcat_questions', expect.arrayContaining(['Q1', 'Q2', 'Q3']))
    fireEvent.press(screen.getByText('Full Mock'))
    await waitFor(() => expect(mockSaveRun).toHaveBeenCalled())
    expect(new Set(mockSaveRun.mock.calls[mockSaveRun.mock.calls.length - 1]![0].questionIds)).toEqual(new Set(['Q2', 'Q3']))
    mockLastSeen = new Map()
  })

  it('P4: Study Sprint uses the same history', async () => {
    mockGetQuestionsByCategory.mockResolvedValue(new Map([['quant', [Q1, Q2, Q3]]]))
    mockLastSeen = new Map([['Q2', 5], ['Q3', 9]]) // Q1 never served
    render(<BlueprintExam />)
    await waitFor(() => expect(screen.getByText(/Study Sprint/)).toBeTruthy())
    fireEvent.press(screen.getByText(/Study Sprint/))
    // 30-minute blueprint: the sprint keeps all 2 items -> Q1 (unseen) + Q2 (oldest seen).
    await waitFor(() => expect(mockSaveRun).toHaveBeenCalled())
    expect(new Set(mockSaveRun.mock.calls[mockSaveRun.mock.calls.length - 1]![0].questionIds)).toEqual(new Set(['Q1', 'Q2']))
    mockLastSeen = new Map()
  })

  it('a Study Sprint sitting is recorded as kind=sprint, never as a mock', async () => {
    render(<BlueprintExam />)
    await waitFor(() => expect(screen.getByText(/Study Sprint/)).toBeTruthy())
    fireEvent.press(screen.getByText(/Study Sprint/))
    await waitFor(() => expect(screen.getByLabelText('Answer choices')).toBeTruthy())
    const optionLabel = screen.queryByRole('radio', { name: '4' }) ? '4' : '2'
    fireEvent.press(screen.getByRole('radio', { name: optionLabel }))
    // Walk to the last question, answering nothing else (P4: the primary reads
    // Next once answered, Skip before, Review on the last question).
    for (let i = 0; i < 5 && !screen.queryByText('Review'); i++) {
      fireEvent.press(screen.queryByText('Skip') ?? screen.getByText('Next'))
    }
    await reviewAndConfirmSubmit()
    expect(mockRecordSession).toHaveBeenCalledWith(expect.objectContaining({ kind: 'sprint' }))
    expect(mockRecordSession).not.toHaveBeenCalledWith(expect.objectContaining({ kind: 'mock' }))
  })

  it('finding #2: a rejected recordAttempts insert still reaches the results screen (telemetry is best-effort)', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    mockRecordAttempts.mockRejectedValueOnce(new Error('disk full'))

    render(<BlueprintExam />)
    await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
    fireEvent.press(screen.getByText('Full Mock'))

    await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))

    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('2'))

    await reviewAndConfirmSubmit()

    // Reached results despite the telemetry insert rejecting — not stranded
    // behind the double-submit guard.
    expect(screen.getByText('By skill')).toBeTruthy()
    expect(warnSpy).toHaveBeenCalledWith('[exam/[slug]] recordAttempts failed:', expect.any(Error))

    warnSpy.mockRestore()
  })

  it('shows the Estimated Admission Score delta after finishing the "upcat" blueprint mock when already ready before', async () => {
    mockSearchParams = { slug: 'upcat' }
    mockGetExamBlueprint.mockResolvedValue({ ...BLUEPRINT, slug: 'upcat' })
    mockLoadSnapshot
      .mockResolvedValueOnce({ status: 'ready', readiness: null, result: { point: 2.40, low: 2.20, high: 2.60 } }) // before
      .mockResolvedValueOnce({ status: 'ready', readiness: null, result: { point: 2.33, low: 2.13, high: 2.53 } }) // after

    render(<BlueprintExam />)
    await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
    fireEvent.press(screen.getByText('Full Mock'))

    await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))

    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('2'))

    await reviewAndConfirmSubmit()

    expect(await screen.findByText('Estimated Admission Score 2.40 → 2.33, lower is better')).toBeTruthy()
  })

  it('does not compute a delta for non-upcat blueprints', async () => {
    // slug stays 'test-mock' (default) — loadAdmissionEstimateSnapshot must not be called.
    render(<BlueprintExam />)
    await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
    fireEvent.press(screen.getByText('Full Mock'))

    await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))

    await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    fireEvent.press(screen.getByText('2'))

    await reviewAndConfirmSubmit()

    expect(mockLoadSnapshot).not.toHaveBeenCalled()
    expect(screen.queryByText(/Estimated Admission Score/)).toBeNull()
  })

  // ── Fix 2: last-question safety ────────────────────────────────────────────
  describe('Fix 2: the last question never submits directly', () => {
    it('opens a review sheet instead of calling submit() when the last question is reached', async () => {
      render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      fireEvent.press(screen.getByText('Full Mock'))

      await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
      fireEvent.press(screen.getByText('4'))
      fireEvent.press(screen.getByText('Next'))
      await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())

      // There is no button labelled "Submit" left bare on the last question.
      expect(screen.queryByText('Submit')).toBeNull()
      fireEvent.press(screen.getByText('Review'))

      expect(mockRecordAttempts).not.toHaveBeenCalled()
      expect(await screen.findByRole('button', { name: /submit (exam|sprint)/i })).toBeTruthy()
    })

    // M6: a fast double tap on the primary from the second-to-last question
    // (both taps land on the same "Next" before it re-renders as "Review")
    // must stop on the last question and never run past the end, never
    // submit: the second tap opens nothing it shouldn't, Review opens the sheet.
    it('a double tap on Next from the second-to-last question never submits and never runs past the end', async () => {
      render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      fireEvent.press(screen.getByText('Full Mock'))
      await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
      fireEvent.press(screen.getByText('4'))
      const next = screen.getByRole('button', { name: 'Next' })
      fireEvent.press(next)
      fireEvent.press(next) // the stale second tap
      await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
      expect(screen.getByText('Question 2 of 2')).toBeTruthy()
      expect(screen.queryByLabelText('Loading question')).toBeNull()
      // The primary is now Review; tapping it twice opens the sheet, never submits.
      const review = screen.getByRole('button', { name: 'Review' })
      fireEvent.press(review)
      fireEvent.press(review)
      expect(await screen.findByRole('button', { name: /submit (exam|sprint)/i })).toBeTruthy()
      await act(async () => {})
      expect(mockRecordAttempts).not.toHaveBeenCalled()
      expect(mockRecordSession).not.toHaveBeenCalled()
      expect(alertSpy).not.toHaveBeenCalled() // no submit confirmation was even asked for
    })

    it('does not submit if the review sheet is dismissed via "Back to exam"', async () => {
      render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      fireEvent.press(screen.getByText('Full Mock'))
      await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
      fireEvent.press(screen.getByText('4'))
      fireEvent.press(screen.getByText('Next'))
      await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
      fireEvent.press(screen.getByText('2'))

      fireEvent.press(screen.getByText('Review'))
      fireEvent.press(await screen.findByRole('button', { name: /back to exam/i }))

      expect(mockRecordAttempts).not.toHaveBeenCalled()
      // Still on the exam screen, not results.
      expect(screen.getByText('1+1?')).toBeTruthy()
    })
  })

  // ── Fix 3: neutral results ──────────────────────────────────────────────────
  describe('Fix 3: results are neutral, no pass/fail or percentile', () => {
    async function reachResults() {
      render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      fireEvent.press(screen.getByText('Full Mock'))
      await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
      fireEvent.press(screen.getByText('1')) // wrong (correct is index 3)
      fireEvent.press(screen.getByText('Next'))
      await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
      fireEvent.press(screen.getByText('1')) // wrong (correct is index 1)
      await reviewAndConfirmSubmit()
    }

    it('never renders pass/fail verdict copy or a percentile', async () => {
      await reachResults()
      const tree = JSON.stringify(screen.toJSON()).toLowerCase()
      expect(tree).not.toContain('great work')
      expect(tree).not.toContain('keep practicing')
      expect(tree).not.toContain('below cut-off')
      expect(tree).not.toContain('percentile')
      expect(tree).not.toMatch(/\d+th\)/) // the old "est. ~62th" ordinal bug
    })

    it('makes "Review N answers" the primary action and "Retake exam" tinted', async () => {
      await reachResults()
      expect(screen.getByText(/^Review (\d+ answers?|answers)$/)).toBeTruthy()
      expect(screen.getByText('Retake exam')).toBeTruthy()
      // Truthful label: it lands on the Mock exams list.
      expect(screen.getByText('Back to mock exams')).toBeTruthy()
    })
  })

  // ── Fix 1: leave-confirmation + persistence ────────────────────────────────
  describe('Fix 1: leave-confirmation and in-progress persistence', () => {
    it('guards leaving while an exam is in progress, and lets router.back() through once confirmed', async () => {
      render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      fireEvent.press(screen.getByText('Full Mock'))
      await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())

      expect(mockUsePreventLeave).toHaveBeenLastCalledWith(true, expect.any(Function))
      const onAttemptLeave = mockUsePreventLeave.mock.calls[mockUsePreventLeave.mock.calls.length - 1]![1] as () => void

      act(() => onAttemptLeave())
      expect(alertSpy).toHaveBeenCalledWith(
        'Leave the mock exam?',
        'Your answers are saved, but the clock keeps running.',
        expect.any(Array),
      )
      const buttons = alertSpy.mock.calls[alertSpy.mock.calls.length - 1]![2] as { text: string; onPress?: () => void }[]
      expect(mockRouterBack).not.toHaveBeenCalled()
      await act(async () => { buttons.find(b => b.text === 'Leave')!.onPress!() })
      await waitFor(() => expect(mockRouterBack).toHaveBeenCalled())
    })

    it('stops guarding once results are shown', async () => {
      render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      fireEvent.press(screen.getByText('Full Mock'))
      await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
      fireEvent.press(screen.getByText('4'))
      fireEvent.press(screen.getByText('Next'))
      await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
      fireEvent.press(screen.getByText('2'))
      await reviewAndConfirmSubmit()

      expect(mockUsePreventLeave).toHaveBeenLastCalledWith(false, expect.any(Function))
    })

    it('persists answers/position to local storage as the student answers questions', async () => {
      render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      fireEvent.press(screen.getByText('Full Mock'))
      await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
      fireEvent.press(screen.getByText('4'))

      await waitFor(() => expect(mockSaveRun).toHaveBeenCalled())
      const lastCall = mockSaveRun.mock.calls[mockSaveRun.mock.calls.length - 1]![0]
      expect(lastCall).toMatchObject({
        runKey: 'exam:test-mock',
        kind: 'exam',
        slug: 'test-mock',
        answers: { 0: 3 },
        questionIds: ['Q2', 'Q1'],
        sectionNames: ['Math', 'Math'],
      })
    })

    it('clears the saved run on submit', async () => {
      render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      fireEvent.press(screen.getByText('Full Mock'))
      await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
      fireEvent.press(screen.getByText('4'))
      fireEvent.press(screen.getByText('Next'))
      await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
      fireEvent.press(screen.getByText('2'))
      await reviewAndConfirmSubmit()

      expect(mockClearRun).toHaveBeenCalledWith('exam:test-mock')
    })

    it('offers "Resume where you left off" on the prestart screen when a saved run exists', async () => {
      mockLoadRun.mockResolvedValue({
        runKey: 'exam:test-mock', kind: 'exam', slug: 'test-mock', mode: 'full',
        questionIds: ['Q2', 'Q1'], sectionNames: ['Math', 'Math'],
        answers: { 0: 3 }, idx: 1, sectionIdx: 0, floorIdx: 0,
        endTime: Date.now() + 60_000, sectionEndTime: null, startedAt: Date.now(), updatedAt: Date.now(),
      })

      render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Resume where you left off')).toBeTruthy())

      fireEvent.press(screen.getByText('Resume where you left off'))

      // Resumed straight into the saved position (idx 1 -> "1+1?") with the
      // saved answer for question 0 already applied.
      await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    })

    // Review finding #1 (HIGH): reorderByIds drops a vanished question and
    // COMPACTS the survivors — answers/idx saved against the original id
    // order must be remapped, or resume lands them on the wrong question.
    it('restores answers onto the right questions when a question was removed from the pool since saving', async () => {
      // Saved run covers 3 questions [Q1, Q2, Q3]; Q2 has since been removed
      // from the current pool (unpublished/deleted) — only Q1 and Q3 remain.
      mockGetQuestionsByCategory.mockResolvedValue(new Map([['quant', [Q1, Q3]]]))
      mockLoadRun.mockResolvedValue({
        runKey: 'exam:test-mock', kind: 'exam', slug: 'test-mock', mode: 'full',
        questionIds: ['Q1', 'Q2', 'Q3'], sectionNames: ['Math', 'Math', 'Math'],
        answers: { 0: 1, 1: 2, 2: 3 }, // Q1->'2', Q2->answer (vanishes), Q3->'12'
        idx: 2, sectionIdx: 0, floorIdx: 0,
        endTime: Date.now() + 60_000, sectionEndTime: null, startedAt: Date.now(), updatedAt: Date.now(),
      })

      render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Resume where you left off')).toBeTruthy())
      fireEvent.press(screen.getByText('Resume where you left off'))

      // idx 2 pointed at Q3 originally; after compaction (Q1, Q3) Q3 is now at
      // index 1 — resume must land ON Q3, not silently drift to some other
      // question at the stale index.
      await waitFor(() => expect(screen.getByText('5+5?')).toBeTruthy())
      expect(screen.getByRole('radio', { name: '12', checked: true })).toBeTruthy()

      // Q1's answer (index 0, unaffected by the compaction) must still be
      // intact after navigating back to it.
      fireEvent.press(screen.getByRole('button', { name: 'Previous question' }))
      await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
      expect(screen.getByRole('radio', { name: '2', checked: true })).toBeTruthy()
    })

    describe('opened from a Resume button (?resume=1)', () => {
      const savedRun = (endTime: number) => ({
        runKey: 'exam:test-mock', kind: 'exam', slug: 'test-mock', mode: 'full',
        questionIds: ['Q2', 'Q1'], sectionNames: ['Math', 'Math'],
        answers: { 0: 3 }, idx: 1, sectionIdx: 0, floorIdx: 0,
        endTime, sectionEndTime: null, startedAt: Date.now(), updatedAt: Date.now(),
      })
      beforeEach(() => { mockSearchParams = { slug: 'test-mock', resume: '1' } })

      it('goes straight back to the question they left', async () => {
        mockLoadRun.mockResolvedValue(savedRun(Date.now() + 60_000))
        render(<BlueprintExam />)
        await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
      })

      it('still asks what to do when the time ran out', async () => {
        mockLoadRun.mockResolvedValue(savedRun(Date.now() - 1000))
        render(<BlueprintExam />)
        await waitFor(() => expect(screen.getByText('Submit what I answered')).toBeTruthy())
        expect(screen.queryByText('1+1?')).toBeNull()
      })

      it('shows the start page when there is nothing to resume', async () => {
        render(<BlueprintExam />)
        await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      })

      it('shows the start page when the saved run could not be read', async () => {
        mockLoadRun.mockRejectedValueOnce(new Error('disk'))
        render(<BlueprintExam />)
        await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      })
    })

    it('reviews only the questions the student reached, under their own numbers', async () => {
      mockLoadRun.mockResolvedValue({
        runKey: 'exam:test-mock', kind: 'exam', slug: 'test-mock', mode: 'full',
        questionIds: ['Q2', 'Q1'], sectionNames: ['Math', 'Math'],
        answers: {}, idx: 0, sectionIdx: 0, floorIdx: 0,
        endTime: Date.now() + 60_000, sectionEndTime: null, startedAt: Date.now(), updatedAt: Date.now(),
      })
      render(<BlueprintExam />)
      fireEvent.press(await screen.findByText('Resume where you left off'))
      await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
      fireEvent.press(screen.getByRole('button', { name: 'All questions' }))
      await pressSubmit(/submit (exam|sprint)/i)
      await waitFor(() => expect(screen.getByText(/never reached are not counted/)).toBeTruthy())
      fireEvent.press(screen.getByRole('button', { name: /^Review 1 answer/ }))
      expect(await screen.findByText(/2\+2\?/)).toBeTruthy()
      expect(screen.queryByText(/1\+1\?/)).toBeNull()
    })

    it('does not offer Resume when no saved run exists', async () => {
      render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      expect(screen.queryByText('Resume where you left off')).toBeNull()
    })

    // Review finding #2 (HIGH): submit() stays in phase 'exam' through its
    // awaits (clearRun is fire-and-forget). If any state the save effect
    // depends on changes during that window — an option tap, or the
    // section-auto-advance timer — the effect would re-insert the just-
    // cleared row, resurrecting a "finished" run as still in-progress.
    it('never re-saves the run once submit has started, even if state changes mid-submit', async () => {
      let resolveAttempts!: () => void
      mockRecordAttempts.mockImplementationOnce(
        () => new Promise<void>(resolve => { resolveAttempts = () => resolve(undefined) }),
      )

      render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      fireEvent.press(screen.getByText('Full Mock'))

      await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
      fireEvent.press(screen.getByText('4'))
      fireEvent.press(screen.getByText('Next'))
      await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
      fireEvent.press(screen.getByText('2'))

      fireEvent.press(screen.getByText('Review'))
      // Kick off submit(); it will suspend on the controlled recordAttempts promise.
      await pressSubmit(/submit (exam|sprint)/i)
      const saveCallsAtSubmitStart = mockSaveRun.mock.calls.length
      expect(mockClearRun).toHaveBeenCalledWith('exam:test-mock')

      // Attempt a state change while submit() is still in flight — inputs
      // should be disabled, so this must be a no-op either way.
      fireEvent.press(screen.getByRole('radio', { name: '1' })) // would flip the Q1 answer if not disabled

      expect(mockSaveRun.mock.calls.length).toBe(saveCallsAtSubmitStart)

      // Let submit() finish.
      await act(async () => { resolveAttempts() })
      await waitFor(() => expect(screen.getByText('By skill')).toBeTruthy())

      // No save was re-triggered by the (blocked) tap, or by reaching results.
      expect(mockSaveRun.mock.calls.length).toBe(saveCallsAtSubmitStart)
    })
  })
  describe('free full mock (P3 Full Access)', () => {
    it('after the free full mock, the prestart offers Full Access instead, and Study Sprint stays free', async () => {
      mockGate.fullMockAllowed = false
      render(<BlueprintExam />)
      expect(await screen.findByText(/used or still in progress/i)).toBeTruthy()
      expect(mockFullMockAllowedNow).toHaveBeenCalledWith(expect.anything(), 'test-mock', 'exam:test-mock')
      expect(screen.queryByRole('button', { name: 'Full Mock' })).toBeNull()
      expect(screen.getByRole('button', { name: /Study Sprint/ })).toBeTruthy()
      expect(primaryActions()).toEqual(['Unlock Full Access'])
      fireEvent.press(screen.getByRole('button', { name: 'Unlock Full Access' }))
      expect(mockRouterPush).toHaveBeenCalledWith('/upgrade?from=full_mock_cap')
    })

    it('unlocks Full Mock on the prestart as soon as Full Access arrives', async () => {
      Object.assign(mockPremium, { enabled: true, unlimited: false })
      mockGate.fullMockAllowed = false
      const { rerender } = render(<BlueprintExam />)
      expect(await screen.findByText(/used or still in progress/i)).toBeTruthy()
      Object.assign(mockPremium, { isPremium: true, unlimited: true })
      mockGate.fullMockAllowed = true
      await act(async () => { rerender(<BlueprintExam />) })
      expect(mockFullMockAllowedNow).toHaveBeenCalledTimes(2)
      expect(screen.queryByText(/used or still in progress/i)).toBeNull()
      expect(screen.getByRole('button', { name: 'Full Mock' })).toBeTruthy()
    })

    it('a mock started with Full Access can still be resumed after it ended', async () => {
      Object.assign(mockPremium, { enabled: true, isPremium: false, unlimited: false })
      mockGate.fullMockAllowed = false
      mockLoadRun.mockResolvedValue({
        runKey: 'exam:test-mock', kind: 'exam', slug: 'test-mock', mode: 'full',
        questionIds: ['Q2', 'Q1'], sectionNames: ['Math', 'Math'],
        answers: { 0: 3 }, idx: 1, sectionIdx: 0, floorIdx: 0,
        endTime: Date.now() + 60_000, sectionEndTime: null, startedAt: Date.now(), updatedAt: Date.now(),
      })
      render(<BlueprintExam />)
      await screen.findByText('Resume where you left off')
      // One maroon action even with a saved mock AND the free one used up.
      expect(primaryActions()).toEqual(['Resume where you left off'])
      expect(screen.getByRole('button', { name: 'Unlock Full Access' })).toBeTruthy()
      expect(screen.getByRole('button', { name: /Study Sprint/ })).toBeTruthy()
      fireEvent.press(screen.getByText('Resume where you left off'))
      await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
    })

    it('re-checks the free full mock once the premium state has loaded (loading is not a lasting pass)', async () => {
      Object.assign(mockPremium, { enabled: true, unlimited: false, loading: true })
      mockGate.fullMockAllowed = true // the gate fails open while loading
      const { rerender } = render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      Object.assign(mockPremium, { loading: false })
      mockGate.fullMockAllowed = false
      await act(async () => { rerender(<BlueprintExam />) })
      expect(await screen.findByText(/used or still in progress/i)).toBeTruthy()
    })

    it('with a free mock left (or the flag off), Full Mock starts as before', async () => {
      render(<BlueprintExam />)
      await waitFor(() => expect(screen.getByText('Full Mock')).toBeTruthy())
      expect(screen.queryByText(/used or still in progress/i)).toBeNull()
    })
  })

  // ── Runner reducer follow-up: a failed submit never loses the run ─────────
  describe('failed / double submit', () => {
    it('a timer submit that throws keeps the saved run, does not retry every second, and a tap retries', async () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
      const rowsSpy = jest.spyOn(require('../../../../utils/attemptRows'), 'buildAttemptRows')
        .mockImplementationOnce(() => { throw new Error('boom') })
      try {
        mockLoadRun.mockResolvedValue({
          runKey: 'exam:test-mock', kind: 'exam', slug: 'test-mock', mode: 'full',
          questionIds: ['Q2', 'Q1'], sectionNames: ['Math', 'Math'],
          answers: { 0: 3 }, idx: 1, sectionIdx: 0, floorIdx: 0,
          endTime: Date.now() + 1200, sectionEndTime: null, startedAt: Date.now(), updatedAt: Date.now(),
        })
        render(<BlueprintExam />)
        fireEvent.press(await screen.findByText('Resume where you left off'))
        await waitFor(() => expect(warnSpy).toHaveBeenCalledWith('[exam/[slug]] submit failed:', expect.any(Error)), { timeout: 5000 })

        expect(mockClearRun).not.toHaveBeenCalled()
        await act(async () => { await new Promise(r => setTimeout(r, 2500)) })
        expect(rowsSpy).toHaveBeenCalledTimes(1) // no submit loop at 00:00
        expect(mockClearRun).not.toHaveBeenCalled()
        expect(screen.getByText('1+1?')).toBeTruthy()

        await reviewAndConfirmSubmit()
        await waitFor(() => expect(screen.getByText('By skill')).toBeTruthy())
        expect(mockClearRun).toHaveBeenCalledWith('exam:test-mock')
      } finally {
        rowsSpy.mockRestore()
        warnSpy.mockRestore()
      }
    }, 15_000)

    it('a late second load during a running attempt does not change the questions or the saved run', async () => {
      let refresh!: () => void
      const subSpy = jest.spyOn(require('../../../../services/queryCache'), 'subscribe')
        .mockImplementation((...a: unknown[]) => { refresh = a[1] as () => void; return () => {} })
      let resolveLate!: (bp: ExamBlueprint) => void
      mockGetExamBlueprint
        .mockResolvedValueOnce(BLUEPRINT)
        .mockImplementationOnce(() => new Promise(r => { resolveLate = r }))
      try {
        render(<BlueprintExam />)
        act(() => refresh()) // a catalog refresh before the first load finished
        fireEvent.press(await screen.findByText('Full Mock'))
        await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
        fireEvent.press(screen.getByText('4'))

        mockGetQuestionsByCategory.mockResolvedValue(new Map([['quant', [Q3]]]))
        await act(async () => { resolveLate(BLUEPRINT); await new Promise(r => setTimeout(r, 50)) })

        expect(screen.getByText('2+2?')).toBeTruthy()
        expect(screen.queryByText('5+5?')).toBeNull()
        expect(mockSaveRun.mock.calls[mockSaveRun.mock.calls.length - 1]![0]).toMatchObject({ questionIds: ['Q2', 'Q1'] })
      } finally {
        subSpy.mockRestore()
      }
    })

    it('a second submit while the first is in flight is ignored', async () => {
      render(<BlueprintExam />)
      fireEvent.press(await screen.findByText('Full Mock'))
      await waitFor(() => expect(screen.getByText('2+2?')).toBeTruthy())
      fireEvent.press(screen.getByText('4'))
      fireEvent.press(screen.getByText('Next'))
      await waitFor(() => expect(screen.getByText('1+1?')).toBeTruthy())
      fireEvent.press(screen.getByText('Review'))
      await pressSubmit(/submit (exam|sprint)/i, 2)
      await waitFor(() => expect(screen.getByText('By skill')).toBeTruthy())
      expect(mockRecordAttempts).toHaveBeenCalledTimes(1)
    })
  })
})
