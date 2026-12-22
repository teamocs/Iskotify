import React from 'react'
import { render, fireEvent, screen, act, within } from '@testing-library/react-native'
import { Share, Alert } from 'react-native'
import { FlashcardExam } from '../FlashcardExam'
import { aria } from '../../../test-utils/aria'
import type { QuizQuestion } from '../../../utils/mcDistractors'

/** Fix 2: the last question opens a review sheet instead of submitting
 *  directly — drives that flow through to an actual submit() call, the same
 *  way a student who taps through the confirmation would. */
async function reviewAndConfirmSubmit() {
  fireEvent.press(screen.getByText('Review'))
  fireEvent.press(await screen.findByRole('button', { name: /submit quiz/i }))
  const alertSpy = Alert.alert as jest.Mock
  const call = alertSpy.mock.calls[alertSpy.mock.calls.length - 1]!
  const buttons = call[2] as { text: string; onPress?: () => void }[]
  await act(async () => {
    buttons.find(b => b.text.toLowerCase() === 'submit')!.onPress!()
  })
}

// ── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('../../../hooks/useDb', () => ({
  useDb: jest.fn(),
}))

// The guard itself is tested in hooks/__tests__/usePreventLeave.test.ts.
const mockUsePreventLeave = jest.fn()
jest.mock('../../../hooks/usePreventLeave', () => ({ usePreventLeave: (...a: unknown[]) => mockUsePreventLeave(...a) }))

jest.mock('../../../services/questionReports', () => ({
  submitQuestionReport: jest.fn().mockResolvedValue(undefined),
}))

jest.mock('../../../hooks/useRecordSession', () => ({
  useRecordSession: jest.fn(),
}))

jest.mock('../../../hooks/useRecordAttempts', () => ({
  useRecordAttempts: jest.fn(),
}))

jest.mock('../../../hooks/useRecordProgress', () => ({
  useRecordProgress: jest.fn(),
}))

jest.mock('../../../hooks/useRecordSrs', () => ({
  useRecordSrs: jest.fn(),
}))


// Redesign M3: the runner's frame changes with the window size class.
let mockBp: 'compact' | 'medium' | 'expanded' = 'compact'
jest.mock('../../../hooks/useBreakpoint', () => ({
  ...jest.requireActual('../../../hooks/useBreakpoint'),
  useBreakpoint: () => mockBp,
}))

// SafeAreaView — just render children
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}))

jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as any)
jest.spyOn(Alert, 'alert').mockImplementation(() => {})

// ── Helpers ──────────────────────────────────────────────────────────────────

const mockDb = { __mock: 'db' }

const mockRecordSession = jest.fn().mockResolvedValue(undefined)
const mockRecordAttempts = jest.fn().mockResolvedValue(undefined)
const mockRecordProgress = jest.fn().mockResolvedValue(undefined)
const mockRecordSrs = jest.fn().mockResolvedValue(undefined)

beforeEach(() => {
  jest.clearAllMocks()

  const { useDb } = require('../../../hooks/useDb')
  ;(useDb as jest.Mock).mockReturnValue(mockDb)

  const { useRecordSession } = require('../../../hooks/useRecordSession')
  ;(useRecordSession as jest.Mock).mockReturnValue({ recordSession: mockRecordSession })

  const { useRecordAttempts } = require('../../../hooks/useRecordAttempts')
  ;(useRecordAttempts as jest.Mock).mockReturnValue({ recordAttempts: mockRecordAttempts })

  const { useRecordProgress } = require('../../../hooks/useRecordProgress')
  ;(useRecordProgress as jest.Mock).mockReturnValue({ recordProgress: mockRecordProgress })

  const { useRecordSrs } = require('../../../hooks/useRecordSrs')
  ;(useRecordSrs as jest.Mock).mockReturnValue({ recordSrs: mockRecordSrs })

  const { submitQuestionReport } = require('../../../services/questionReports')
  ;(submitQuestionReport as jest.Mock).mockResolvedValue(undefined)
})

const QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    stem: 'What is 2 + 2?',
    options: ['3', '4', '5', '6'],
    answerIndex: 1,
    explanation: 'Basic arithmetic.',
  },
  {
    id: 'q2',
    stem: 'Capital of the Philippines?',
    options: ['Cebu', 'Davao', 'Manila', 'Makati'],
    answerIndex: 2,
    explanation: 'Manila is the capital.',
  },
  {
    id: 'q3',
    stem: 'Color of the sky?',
    options: ['Red', 'Blue', 'Green', 'Yellow'],
    answerIndex: 1,
    explanation: 'The sky appears blue.',
  },
]

const DEFAULT_PROPS = {
  title: 'Sample Exam',
  questions: QUESTIONS,
  listingSlug: 'test-listing',
  onExit: jest.fn(),
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('FlashcardExam', () => {
  it('1. selecting an option does NOT auto-advance — still shows Q1, Next button present', () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)

    // Verify Q1 stem is visible
    expect(screen.getByText('What is 2 + 2?')).toBeTruthy()

    // Tap option "4" (index 1)
    fireEvent.press(screen.getByText('4'))

    // Still on Q1 — stem still visible, Q2 stem NOT visible
    expect(screen.getByText('What is 2 + 2?')).toBeTruthy()
    expect(screen.queryByText('Capital of the Philippines?')).toBeNull()

    // Next button is present
    expect(screen.getByText('Next')).toBeTruthy()
  })

  it('14. renders the question figure on the exam screen when the question carries an image', () => {
    const withImage: QuizQuestion[] = [
      { ...QUESTIONS[0]!, imageUrl: 'https://example.com/circuit.png', imageAlt: 'Series circuit' },
      ...QUESTIONS.slice(1),
    ]
    render(<FlashcardExam {...DEFAULT_PROPS} questions={withImage} />)
    expect(screen.getByLabelText('Series circuit')).toBeTruthy()
  })

  it('2. pressing Next advances to Q2', () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)

    // Answer Q1 then press Next
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))

    // Now on Q2
    expect(screen.getByText('Capital of the Philippines?')).toBeTruthy()
    expect(screen.queryByText('What is 2 + 2?')).toBeNull()
  })

  it('3. answering all + Submit shows the results screen with score', async () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)

    // Q1 — answer correctly (index 1 = "4")
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))

    // Q2 — answer correctly (index 2 = "Manila")
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))

    // Q3 — answer correctly (index 1 = "Blue"); last question → review sheet
    fireEvent.press(screen.getByText('Blue'))

    await reviewAndConfirmSubmit()

    // Results screen: score 3/3 = 100%
    expect(screen.getByText('100%')).toBeTruthy()
    expect(screen.getByText('3 of 3')).toBeTruthy()
    expect(mockRecordSession).toHaveBeenCalledWith(
      expect.objectContaining({ score: 3, total: 3, listingSlug: 'test-listing' }),
    )
  })

  it('9. submit writes a question_attempts row per question and a user_progress row per card (Task D)', async () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)

    // Q1 correct, Q2 correct, Q3 WRONG (index 0 = "Red", correct is index 1)
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Red'))

    await reviewAndConfirmSubmit()

    expect(mockRecordAttempts).toHaveBeenCalledTimes(1)
    const attemptRows = mockRecordAttempts.mock.calls[0]![0] as any[]
    expect(attemptRows).toHaveLength(3)
    expect(attemptRows.map(r => r.questionId)).toEqual(['q1', 'q2', 'q3'])
    expect(attemptRows[0]).toMatchObject({ sourceTable: 'flashcards', listingSlug: 'test-listing', correctIndex: 1, selectedIndex: 1, correct: true })
    expect(attemptRows[2]).toMatchObject({ correctIndex: 1, selectedIndex: 0, correct: false })

    expect(mockRecordProgress).toHaveBeenCalledTimes(1)
    const progressRows = mockRecordProgress.mock.calls[0]![0] as any[]
    expect(progressRows).toEqual([
      { flashcardId: 'q1', correct: true, answeredAt: expect.any(Number) },
      { flashcardId: 'q2', correct: true, answeredAt: expect.any(Number) },
      { flashcardId: 'q3', correct: false, answeredAt: expect.any(Number) },
    ])
  })

  it('12. submit calls recordSrs (Task H) with one row per card carrying correctness + elapsed time', async () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)

    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Red')) // wrong

    await reviewAndConfirmSubmit()

    expect(mockRecordSrs).toHaveBeenCalledTimes(1)
    const srsRows = mockRecordSrs.mock.calls[0]![0] as any[]
    expect(srsRows).toHaveLength(3)
    expect(srsRows[0]).toMatchObject({ flashcardId: 'q1', correct: true })
    expect(srsRows[2]).toMatchObject({ flashcardId: 'q3', correct: false })
    expect(srsRows.every(r => typeof r.elapsedMs === 'number')).toBe(true)
  })

  it('13. a rejected recordSrs never breaks submit — the results screen still renders (fire-and-forget/error-isolated)', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    mockRecordSrs.mockRejectedValueOnce(new Error('SQLITE_BUSY'))

    render(<FlashcardExam {...DEFAULT_PROPS} />)

    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Blue'))

    await reviewAndConfirmSubmit()

    // Submit still completed — results screen rendered, recordSession still fired.
    expect(screen.getByText('100%')).toBeTruthy()
    expect(mockRecordSession).toHaveBeenCalled()

    // Let the rejected recordSrs promise settle and be swallowed.
    await new Promise(r => setTimeout(r, 0))
    expect(warnSpy).toHaveBeenCalledWith('[FlashcardExam] recordSrs failed:', expect.any(Error))

    warnSpy.mockRestore()
  })

  it('10. a question left unanswered (Skip to the end, Submit) writes a null-selectedIndex attempt row', async () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)

    // Skip Q1 unanswered, answer Q2, skip to Q3 and submit without answering it.
    fireEvent.press(screen.getByText('Skip'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))

    await reviewAndConfirmSubmit()

    const attemptRows = mockRecordAttempts.mock.calls[0]![0] as any[]
    expect(attemptRows[0]).toMatchObject({ selectedIndex: null, correct: false })
    expect(attemptRows[2]).toMatchObject({ selectedIndex: null, correct: false })
  })

  it('11. retaking after a submit resets the sessionKey and timing baseline (does not carry over attempt 1\'s elapsed time)', async () => {
    // Deterministic clock: FlashcardExam has no interval timers of its own, so
    // fully controlling Date.now() lets us prove the retake reset precisely
    // instead of relying on real elapsed wall-clock time in a fast test run.
    let t = 1_000_000
    const dateSpy = jest.spyOn(Date, 'now').mockImplementation(() => t)

    render(<FlashcardExam {...DEFAULT_PROPS} />)
    const tick = () => { t += 100 }

    tick(); fireEvent.press(screen.getByText('4'))
    tick(); fireEvent.press(screen.getByText('Next'))
    tick(); fireEvent.press(screen.getByText('Manila'))
    tick(); fireEvent.press(screen.getByText('Next'))
    tick(); fireEvent.press(screen.getByText('Blue'))
    tick()
    await reviewAndConfirmSubmit()
    const firstCall = mockRecordAttempts.mock.calls[0]![0] as any[]
    const firstSessionKey = firstCall[0].sessionKey

    t += 5000 // idle time on the results screen before retaking
    await act(async () => {
      fireEvent.press(screen.getByText('Retake quiz'))
    })

    tick(); fireEvent.press(screen.getByText('4'))
    tick(); fireEvent.press(screen.getByText('Next'))
    tick(); fireEvent.press(screen.getByText('Manila'))
    tick(); fireEvent.press(screen.getByText('Next'))
    tick(); fireEvent.press(screen.getByText('Blue'))
    tick()
    await reviewAndConfirmSubmit()

    expect(mockRecordAttempts).toHaveBeenCalledTimes(2)
    const secondCall = mockRecordAttempts.mock.calls[1]![0] as any[]
    expect(secondCall[0].sessionKey).toBeGreaterThan(firstSessionKey)
    // Bug this guards against: if timingRef/attemptStartRef weren't reset on
    // retake, attempt 2's rows would carry over the ~5000ms results-screen
    // idle gap plus all of attempt 1's dwell time onto idx 0.
    const secondTotalElapsed = secondCall.reduce((sum: number, r: any) => sum + r.elapsedMs, 0)
    expect(secondTotalElapsed).toBeLessThan(1000)

    dateSpy.mockRestore()
  })

  it('finding #2: a rejected recordAttempts insert still reaches the results screen (telemetry is best-effort)', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    mockRecordAttempts.mockRejectedValueOnce(new Error('disk full'))

    render(<FlashcardExam {...DEFAULT_PROPS} />)

    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Blue'))

    await reviewAndConfirmSubmit()

    expect(screen.getByText('100%')).toBeTruthy()
    expect(warnSpy).toHaveBeenCalledWith('[FlashcardExam] recordAttempts failed:', expect.any(Error))

    warnSpy.mockRestore()
  })

  it('finding #2: the submittedRef guard blocks a rapid re-tap of the confirmed submit from double-inserting attempt/progress rows', async () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)

    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Blue'))

    fireEvent.press(screen.getByText('Review'))
    fireEvent.press(await screen.findByRole('button', { name: /submit quiz/i }))
    const alertSpy = Alert.alert as jest.Mock
    const buttons = alertSpy.mock.calls[alertSpy.mock.calls.length - 1]![2] as { text: string; onPress?: () => void }[]
    const confirmSubmit = buttons.find(b => b.text.toLowerCase() === 'submit')!.onPress!
    await act(async () => {
      confirmSubmit() // rapid re-tap before the first submit() settles
      confirmSubmit()
    })

    expect(mockRecordAttempts).toHaveBeenCalledTimes(1)
    expect(mockRecordProgress).toHaveBeenCalledTimes(1)
  })

  it('4. "Retake quiz" returns to Q1', async () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)

    // Answer all and submit
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Blue'))
    await reviewAndConfirmSubmit()

    // On results — press Retake
    await act(async () => {
      fireEvent.press(screen.getByText('Retake quiz'))
    })

    // Back to Q1
    expect(screen.getByText('What is 2 + 2?')).toBeTruthy()
    expect(screen.queryByText('100%')).toBeNull()
  })

  it('5. "Share score" calls Share.share with the correct message', async () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)

    // Answer all and submit
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Blue'))
    await reviewAndConfirmSubmit()

    await act(async () => {
      fireEvent.press(screen.getByText('Share score'))
    })

    expect(Share.share).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('Sample Exam') }),
    )
  })

  it('renders "No questions available" when questions array is empty', () => {
    render(<FlashcardExam {...DEFAULT_PROPS} questions={[]} />)
    expect(screen.getByText('No questions available')).toBeTruthy()
  })

  it('6. ⚐ Report opens the reason modal; submitting reports with reason + snapshot and shows "Reported ✓"', async () => {
    const { submitQuestionReport } = require('../../../services/questionReports')
    render(<FlashcardExam {...DEFAULT_PROPS} />)

    // Open the report modal from Q1
    fireEvent.press(screen.getByRole('button', { name: 'Report this question' }))
    expect(screen.getByText('Report this question')).toBeTruthy()

    // No report submitted yet
    expect(submitQuestionReport).not.toHaveBeenCalled()

    // Pick a preset reason and submit
    fireEvent.press(screen.getByText('Wrong answer'))
    await act(async () => {
      fireEvent.press(screen.getByText('Submit'))
    })

    expect(submitQuestionReport).toHaveBeenCalledTimes(1)
    expect(submitQuestionReport).toHaveBeenCalledWith(mockDb, {
      questionId: 'q1',
      sourceTable: 'flashcards',
      questionText: 'What is 2 + 2?',
      reason: 'Wrong answer',
    })

    // The row under the question turns into an inert "Reported"
    expect(screen.getByText('Reported')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Report this question' })).toBeNull()
  })

  it('8. selecting an option marks that option, and only that one, as the checked radio', () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)

    fireEvent.press(screen.getByText('4'))

    expect(screen.getAllByRole('radio')).toHaveLength(4)
    expect(screen.getAllByRole('radio', { checked: true })).toHaveLength(1)
  })

  // ── Fix 2: last-question safety ────────────────────────────────────────────
  it('Fix 2: the last question never submits directly — it opens a review sheet', async () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Blue'))

    expect(screen.queryByText('Submit')).toBeNull()
    fireEvent.press(screen.getByText('Review'))

    expect(mockRecordAttempts).not.toHaveBeenCalled()
    expect(await screen.findByRole('button', { name: /submit quiz/i })).toBeTruthy()
  })

  // ── Fix 3: neutral results ──────────────────────────────────────────────────
  it('Fix 3: results never show pass/fail verdict copy, and "Review mistakes" leads', async () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Red')) // wrong
    await reviewAndConfirmSubmit()

    const tree = JSON.stringify(screen.toJSON()).toLowerCase()
    expect(tree).not.toContain('great work')
    expect(tree).not.toContain('keep practicing')
    // P4: one primary "Review N answers" (the wrong and skipped ones), a tinted retake.
    expect(screen.getByText('Review 1 answer')).toBeTruthy()
    expect(screen.getByText('Retake quiz')).toBeTruthy()
  })

  it('the flag marks a question for review: the overview says so, and it reports nothing', async () => {
    const { submitQuestionReport } = require('../../../services/questionReports')
    render(<FlashcardExam {...DEFAULT_PROPS} />)
    fireEvent.press(screen.getByRole('button', { name: 'Mark for review' }))
    fireEvent.press(screen.getByRole('button', { name: 'All questions' }))
    expect(await screen.findByLabelText('Question 1, unanswered, marked for review, current question')).toBeTruthy()
    expect(submitQuestionReport).not.toHaveBeenCalled()
  })

  it('7. cancelling the report modal does not submit and keeps the report button', async () => {
    const { submitQuestionReport } = require('../../../services/questionReports')
    render(<FlashcardExam {...DEFAULT_PROPS} />)

    fireEvent.press(screen.getByRole('button', { name: 'Report this question' }))
    await act(async () => {
      fireEvent.press(screen.getByText('Cancel'))
    })

    expect(submitQuestionReport).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Report this question' })).toBeTruthy()
    expect(screen.queryByText('Reported')).toBeNull()
  })
})

// ── Redesign M3: the focus-mode frame shared with exam/[slug].tsx ────────────
describe('FlashcardExam focus-mode frame (redesign M3)', () => {
  const flat = (el: any) => Object.assign({}, ...[el.props.style].flat(Infinity).filter(Boolean))
  afterEach(() => { mockBp = 'compact' })

  it('orients with "Question n of N" and an answered-progress bar, and has no timer', () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)
    expect(screen.getByText('Question 1 of 3')).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Answered 0 of 3' })).toBeTruthy()
    fireEvent.press(screen.getByText('4'))
    expect(screen.getByRole('progressbar', { name: 'Answered 1 of 3' })).toBeTruthy()
    expect(screen.queryByText(/^\d{1,2}:\d{2}$/)).toBeNull()
  })

  it('has a 44pt, named Exit control that calls onExit', () => {
    const onExit = jest.fn()
    render(<FlashcardExam {...DEFAULT_PROPS} onExit={onExit} />)
    const exit = screen.getByRole('button', { name: 'Leave quiz' })
    expect(flat(exit).minWidth ?? flat(exit).width).toBeGreaterThanOrEqual(44)
    fireEvent.press(exit)
    expect(onExit).toHaveBeenCalled()
  })

  it('asks before leaving once a question is answered, because the answers are not saved', () => {
    const onExit = jest.fn()
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    render(<FlashcardExam {...DEFAULT_PROPS} onExit={onExit} />)
    fireEvent.press(screen.getAllByRole('radio')[0]!)
    expect(mockUsePreventLeave).toHaveBeenLastCalledWith(true, expect.any(Function))
    fireEvent.press(screen.getByRole('button', { name: 'Leave quiz' }))
    expect(onExit).not.toHaveBeenCalled()
    const buttons = alertSpy.mock.calls.at(-1)![2] as { text: string; onPress?: () => void }[]
    act(() => { buttons.find(b => b.text === 'Leave')!.onPress!() })
    expect(onExit).toHaveBeenCalledTimes(1)
    expect(mockUsePreventLeave).toHaveBeenLastCalledWith(false, expect.any(Function))
  })

  it('on phones opens the navigator as a sheet from the header (no 30px strip)', async () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)
    expect(screen.queryByTestId('qnav')).toBeNull()
    expect(screen.queryByTestId('question-nav-panel')).toBeNull()
    fireEvent.press(screen.getByRole('button', { name: 'All questions' }))
    expect(await screen.findByText('Review your answers')).toBeTruthy()
  })

  it('on expanded widths shows the navigator as a side panel with 44pt cells and the current cell named', () => {
    mockBp = 'expanded'
    render(<FlashcardExam {...DEFAULT_PROPS} />)
    const panel = screen.getByTestId('question-nav-panel')
    expect(screen.queryByRole('button', { name: 'All questions' })).toBeNull()
    const cells = within(panel).getAllByLabelText(/^Question \d+, /)
    expect(cells).toHaveLength(3)
    for (const c of cells) expect(flat(c).minWidth ?? flat(c).width).toBeGreaterThanOrEqual(44)
    expect(within(panel).getByLabelText('Question 1, unanswered, current question')).toBeTruthy()
    fireEvent.press(within(panel).getByLabelText('Question 3, unanswered'))
    expect(screen.getByText('Color of the sky?')).toBeTruthy()
  })

  it('caps the reading column at 720 with the options under the question and the footer inside it', () => {
    mockBp = 'expanded'
    render(<FlashcardExam {...DEFAULT_PROPS} />)
    const col = screen.getByTestId('runner-reading-column')
    expect(flat(col).maxWidth).toBeLessThanOrEqual(720)
    expect(within(col).getByText('What is 2 + 2?')).toBeTruthy()
    expect(within(col).getAllByRole('radio')).toHaveLength(4)
    const footer = screen.getByTestId('runner-footer')
    expect(flat(footer).maxWidth).toBeLessThanOrEqual(720)
    // P4: the primary reads Skip ("Skip this question") until the question is answered.
    expect(within(footer).getByRole('button', { name: 'Skip this question' })).toBeTruthy()
    expect(within(footer).getByRole('button', { name: 'Previous question' })).toBeTruthy()
  })

  it('shows the empty case as a page with one way back (no glyph arrow)', () => {
    const onExit = jest.fn()
    render(<FlashcardExam {...DEFAULT_PROPS} questions={[]} onExit={onExit} />)
    expect(screen.getByTestId('screen-scroll')).toBeTruthy()
    expect(screen.queryByText(/←/)).toBeNull()
    fireEvent.press(screen.getByRole('button', { name: 'Go back' }))
    expect(onExit).toHaveBeenCalled()
  })

  it('shows results on a titled page with a way back that calls onExit', async () => {
    const onExit = jest.fn()
    render(<FlashcardExam {...DEFAULT_PROPS} onExit={onExit} />)
    fireEvent.press(screen.getByText('4')) // submit is blocked until something is answered
    fireEvent.press(screen.getByRole('button', { name: 'All questions' }))
    fireEvent.press(await screen.findByRole('button', { name: /submit quiz/i }))
    const alertSpy = Alert.alert as jest.Mock
    const buttons = alertSpy.mock.calls[alertSpy.mock.calls.length - 1]![2] as { text: string; onPress?: () => void }[]
    await act(async () => { buttons.find(b => b.text === 'Submit')!.onPress!() })
    expect(await screen.findByRole('header', { name: 'Quiz complete.' })).toBeTruthy()
    expect(screen.getByTestId('screen-scroll')).toBeTruthy()
    expect(screen.queryByText(/←/)).toBeNull()
    fireEvent.press(screen.getByRole('button', { name: 'Go back' }))
    expect(onExit).toHaveBeenCalled()
  })
  it('disables the options and actions while submit() is in flight, like the other runners', async () => {
    let resolveAttempts!: () => void
    mockRecordAttempts.mockImplementationOnce(
      () => new Promise<void>(resolve => { resolveAttempts = () => resolve(undefined) }),
    )
    render(<FlashcardExam {...DEFAULT_PROPS} />)
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Blue'))

    await reviewAndConfirmSubmit()

    // Still on the runner (recordAttempts is pending) — everything is inert.
    expect(screen.getByText('Color of the sky?')).toBeTruthy()
    expect(aria(screen.getByRole('button', { name: 'Previous question' }), 'aria-disabled')).toBe(true)
    expect(aria(screen.getByRole('button', { name: 'Review answers before submitting' }), 'aria-disabled')).toBe(true)
    fireEvent.press(screen.getByText('Red')) // would flip the answer if not disabled
    expect(aria(screen.getByRole('radio', { name: /Blue/ }), 'aria-checked')).toBe(true)
    expect(aria(screen.getByRole('radio', { name: /Red/ }), 'aria-checked')).toBe(false)

    await act(async () => { resolveAttempts() })
    expect(await screen.findByText('3 of 3')).toBeTruthy()
  })
})

describe('FlashcardExam — logic audit A6', () => {
  it('only answered questions reach user_progress and SRS (an unanswered card is not a lapse)', async () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)
    fireEvent.press(screen.getByText('Skip'))           // q1 unanswered
    fireEvent.press(screen.getByText('Manila'))         // q2 correct
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Red'))            // q3 wrong
    await reviewAndConfirmSubmit()

    const progressRows = mockRecordProgress.mock.calls[0]![0] as any[]
    expect(progressRows.map(r => r.flashcardId)).toEqual(['q2', 'q3'])
    const srsRows = mockRecordSrs.mock.calls[0]![0] as any[]
    expect(srsRows.map(r => r.flashcardId)).toEqual(['q2', 'q3'])
  })

  it('blocks submitting a run with nothing answered (no all-wrong record)', async () => {
    render(<FlashcardExam {...DEFAULT_PROPS} />)
    fireEvent.press(screen.getByText('Skip'))
    fireEvent.press(screen.getByText('Skip'))
    fireEvent.press(screen.getByText('Review'))
    expect(await screen.findByText(/answer at least one question/i)).toBeTruthy()
    const btn = screen.getByRole('button', { name: /submit quiz/i })
    expect(aria(btn, 'aria-disabled')).toBe(true)
    fireEvent.press(btn)
    expect(mockRecordProgress).not.toHaveBeenCalled()
    expect(mockRecordSession).not.toHaveBeenCalled()
  })

  it('a rejected recordProgress never strands the student — results still render', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    mockRecordProgress.mockRejectedValueOnce(new Error('disk full'))
    render(<FlashcardExam {...DEFAULT_PROPS} />)
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Blue'))
    await reviewAndConfirmSubmit()
    expect(screen.getByText('100%')).toBeTruthy()
    expect(warnSpy).toHaveBeenCalledWith('[FlashcardExam] recordProgress failed:', expect.any(Error))
    expect(mockRecordSession).toHaveBeenCalled()
    warnSpy.mockRestore()
  })

  it('a rejected recordSession is caught (no unhandled rejection) and results render', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    mockRecordSession.mockRejectedValueOnce(new Error('locked'))
    render(<FlashcardExam {...DEFAULT_PROPS} />)
    fireEvent.press(screen.getByText('4'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Blue'))
    await reviewAndConfirmSubmit()
    await new Promise(r => setTimeout(r, 0))
    expect(screen.getByText('100%')).toBeTruthy()
    expect(warnSpy).toHaveBeenCalledWith('[FlashcardExam] recordSession failed:', expect.any(Error))
    warnSpy.mockRestore()
  })

  it('records kind=flashcard and a retake starts a fresh sitting (startTime/attemptKey advance)', async () => {
    let t = 2_000_000
    const dateSpy = jest.spyOn(Date, 'now').mockImplementation(() => t)
    render(<FlashcardExam {...DEFAULT_PROPS} />)
    const answerAll = () => {
      fireEvent.press(screen.getByText('4')); fireEvent.press(screen.getByText('Next'))
      fireEvent.press(screen.getByText('Manila')); fireEvent.press(screen.getByText('Next'))
      fireEvent.press(screen.getByText('Blue'))
    }
    answerAll()
    t += 100
    await reviewAndConfirmSubmit()
    const first = mockRecordSession.mock.calls[0]![0]
    expect(first.kind).toBe('flashcard')

    t += 5000
    await act(async () => { fireEvent.press(screen.getByText('Retake quiz')) })
    answerAll()
    t += 100
    await reviewAndConfirmSubmit()
    const second = mockRecordSession.mock.calls[1]![0]
    expect(second.startTime).toBeGreaterThan(first.startTime)
    dateSpy.mockRestore()
  })

  it('F14: instant mode checks each pick, explains it, finishes in one tap and resets on retake', async () => {
    render(<FlashcardExam {...DEFAULT_PROPS} questions={QUESTIONS.slice(0, 2)} instant />)
    fireEvent.press(screen.getByText('3')) // wrong
    expect(screen.queryByText('Basic arithmetic.')).toBeNull()
    fireEvent.press(screen.getByRole('button', { name: 'Check my answer' }))
    expect(screen.getByText('Not quite. The answer is B. Here’s why…')).toBeTruthy()
    expect(screen.getByText('Basic arithmetic.')).toBeTruthy()
    fireEvent.press(screen.getByText('4')) // too late to change
    fireEvent.press(screen.getByText('Next'))
    fireEvent.press(screen.getByText('Manila'))
    fireEvent.press(screen.getByRole('button', { name: 'Check my answer' }))
    await act(async () => { fireEvent.press(screen.getByText('Finish')) })
    expect(screen.getByText('Quiz complete.')).toBeTruthy()
    expect(Alert.alert).not.toHaveBeenCalled()
    expect(mockRecordSession).toHaveBeenCalledWith(expect.objectContaining({ score: 1, total: 2 }))

    fireEvent.press(screen.getByText('Retake quiz'))
    fireEvent.press(screen.getByText('4'))
    expect(screen.getByRole('button', { name: 'Check my answer' })).toBeTruthy()
    expect(screen.queryByText('Basic arithmetic.')).toBeNull()
  })
})
