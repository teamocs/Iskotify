import React from 'react'
import { render, screen, fireEvent, act, waitFor, within } from '@testing-library/react-native'
import { Alert } from 'react-native'
import PracticeScreen from '../practice'
import { aria } from '../../../test-utils/aria'
import { primaryActions } from '../../../test-utils/primaryActions'

// Practice leads with the mock, as an exam ticket with the tab's one primary
// action, then the shared next step as a slim row, the quick starts, Subjects,
// Your decks and Tools. Readiness grids, My Focus and AI feedback moved out (Today and
// Progress own them).

/** What the screen does each time the tab is opened again. */
const mockFocusCb: { current: (() => void) | null } = { current: null }
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: () => true,
  useFocusEffect: (cb: any) => { mockFocusCb.current = cb },
}))

jest.mock('../../../hooks/useProfileName', () => ({
  useProfileName: () => 'Ana Reyes',
}))

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))

const mockUsePracticeData = jest.fn()
jest.mock('../../../hooks/usePracticeData', () => ({
  usePracticeData: () => mockUsePracticeData(),
}))

const mockFocusListings: any[] = []
const mockFocusLoaded = { value: true }
jest.mock('../../../hooks/useFocusListings', () => ({
  useFocusListings: () => ({ focusListings: mockFocusListings, loaded: mockFocusLoaded.value }),
}))

const mockCountOpenMistakes = jest.fn()
jest.mock('../../../services/questionHistory', () => ({
  countOpenMistakes: (...a: any[]) => mockCountOpenMistakes(...a),
}))

const mockDecks: any[] = []
const mockCreateDeck = jest.fn().mockResolvedValue(undefined)
const mockDeleteDeck = jest.fn().mockResolvedValue(undefined)
jest.mock('../../../hooks/useSavedDecks', () => ({
  useSavedDecks: () => ({ decks: mockDecks, createDeck: mockCreateDeck, deleteDeck: (...a: any[]) => mockDeleteDeck(...a) }),
}))

jest.mock('../../../hooks/useDb', () => {
  const db = {}
  return { useDb: () => db }
})

const mockGetSubjectPct = jest.fn()
jest.mock('../../../services/homeAggregates', () => ({
  getSubjectRecentAccuracy: (...a: any[]) => mockGetSubjectPct(...a),
}))

const mockGetDueCounts = jest.fn()
jest.mock('../../../services/srsAggregates', () => ({
  getDueCounts: (...args: any[]) => mockGetDueCounts(...args),
}))

const mockListPublishedBlueprints = jest.fn()
jest.mock('../../../services/examBlueprints', () => ({
  ...jest.requireActual('../../../services/examBlueprints'),
  listRunnableBlueprints: (...args: any[]) => mockListPublishedBlueprints(...args),
}))

const mockSubtestAccuracy = jest.fn()
const mockHasTakenDiagnostic = jest.fn()
const mockHasReviewContent = jest.fn()
jest.mock('../../../services/practiceSignals', () => ({
  getUpcatSubtestAccuracy: (...a: any[]) => mockSubtestAccuracy(...a),
  hasTakenDiagnostic: (...a: any[]) => mockHasTakenDiagnostic(...a),
  hasReviewContent: (...a: any[]) => mockHasReviewContent(...a),
}))

const mockRuns = { value: new Map<string, any>(), resume: null as any }
const mockRefreshRuns = jest.fn().mockResolvedValue(undefined)
jest.mock('../../../hooks/useUnfinishedMocks', () => ({
  useUnfinishedMocks: () => ({ runs: mockRuns.value, resume: mockRuns.resume, refresh: mockRefreshRuns }),
}))

// Today's plan: nothing planned unless a test says so, so Practice's own pick shows.
const mockPlan = { value: {} as any }
const noPlan = { items: [] as any[], loading: false, error: false, allDone: false, tomorrowItemCount: 0, refresh: jest.fn().mockResolvedValue(undefined) }
jest.mock('../../../hooks/useStudyPlan', () => ({ useStudyPlan: () => mockPlan.value }))

jest.mock('../../../services/queryCache', () => ({
  cachedQuery: async (_key: string, _ttl: number, fetcher: () => Promise<any>) => fetcher(),
  invalidate: jest.fn(),
  subscribe: jest.fn(() => jest.fn()),
}))

jest.mock('../../../services/sync', () => ({ syncOnLaunch: jest.fn() }))

const { router } = require('expo-router')

const emptyPracticeData = {
  subjects: [],
  topicRows: [],
  recommendedTopics: [],
  totalCards: 0,
  cardCountByTopic: {},
  topicIdsByListingSlug: {},
  refresh: jest.fn(),
  loaded: true,
}

const UPCAT = { slug: 'upcat', name: 'UP College Admission Test', acronym: 'UPCAT', totalItems: 180, totalTimeMinutes: 150, items: 180, minutes: 150 }
const ACET = { slug: 'acet', name: 'Ateneo College Entrance Test', acronym: 'ACET', totalItems: 120, totalTimeMinutes: 120, items: 120, minutes: 120 }

async function renderSettled() {
  render(<PracticeScreen />)
  await act(async () => {})
}

describe('PracticeScreen (redesign M2)', () => {
  afterEach(async () => { await act(async () => {}) })

  beforeEach(() => {
    router.push.mockClear()
    mockUsePracticeData.mockReturnValue(emptyPracticeData)
    mockListPublishedBlueprints.mockReset().mockResolvedValue([])
    mockGetDueCounts.mockReset().mockResolvedValue({ total: 0, byTopic: {} })
    mockGetSubjectPct.mockReset().mockResolvedValue([])
    mockRuns.value = new Map()
    mockRuns.resume = null
    mockPlan.value = noPlan
    mockCreateDeck.mockClear()
    mockFocusListings.splice(0)
    mockFocusLoaded.value = true
    mockCountOpenMistakes.mockReset().mockResolvedValue(0)
    mockSubtestAccuracy.mockReset().mockResolvedValue([])
    mockHasTakenDiagnostic.mockReset().mockResolvedValue(false)
    mockHasReviewContent.mockReset().mockResolvedValue(false)
    mockDecks.splice(0)
  })

  // iOS redesign P2b: native tabs minimize on the first-descendant scroll
  // view; with the P3 inset groups the page scroll must still be it.
  it('iOS: the page scroll view is the first descendant', () => {
    const { Platform } = require('react-native')
    const { firstScrollDescendant } = require('../../../test-utils/firstScrollDescendant')
    const os = Platform.OS
    Platform.OS = 'ios'
    try {
      const r = render(<PracticeScreen />)
      expect(firstScrollDescendant(r.UNSAFE_root)?.props.testID).toBe('screen-scroll')
    } finally {
      Platform.OS = os
    }
  })

  // P4: a quick-start row at the top — Diagnostic, Sprint, Drill, Mistakes.
  describe('quick start', () => {
    const quick = () => screen.getByTestId('practice-quick-start')

    it('offers three tiles without UPCAT in focus (Mistakes is UPCAT-only), each a 44pt+ button', async () => {
      await renderSettled()
      const tiles = within(quick()).getAllByRole('button')
      expect(tiles.map(b => b.props.accessibilityLabel)).toEqual([
        'Diagnostic, See where you stand',
        'Sprint, Pick an exam · 30 min',
        'Drill, Choose an exam first',
      ])
    })

    it('adds the Mistakes tile when UPCAT is in focus', async () => {
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      await renderSettled()
      expect(within(quick()).getAllByRole('button').map(b => b.props.accessibilityLabel)).toContain('Mistakes, None yet')
    })

    it('while mock exams load: neutral subtitles, and Sprint/Diagnostic/Drill do nothing on tap', async () => {
      mockListPublishedBlueprints.mockReturnValue(new Promise(() => {}))
      mockFocusListings.push({ slug: 'acet', priority: 1, addedAt: 0, title: 'ACET', type: 'exam' })
      await renderSettled()
      const sprint = within(quick()).getByRole('button', { name: 'Sprint, 30 min' })
      expect(aria(sprint, 'aria-disabled')).toBe(true)
      expect(within(quick()).queryByText(/Pick an exam/)).toBeNull()
      fireEvent.press(sprint)
      fireEvent.press(within(quick()).getByRole('button', { name: /^Diagnostic/ }))
      fireEvent.press(within(quick()).getByRole('button', { name: /^Drill/ }))
      expect(router.push).not.toHaveBeenCalled()
    })

    it('Diagnostic targets a non-UPCAT focus exam that has a runnable blueprint', async () => {
      mockFocusListings.push({ slug: 'acet', priority: 1, addedAt: 0, title: 'ACET', type: 'exam' })
      mockListPublishedBlueprints.mockResolvedValue([UPCAT, ACET])
      await renderSettled()
      fireEvent.press(within(quick()).getByRole('button', { name: /^Diagnostic/ }))
      expect(router.push).toHaveBeenCalledWith('/practice/diagnostic?exam=acet')
    })

    it('Diagnostic is the plain UPCAT diagnostic when UPCAT leads', async () => {
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      mockListPublishedBlueprints.mockResolvedValue([UPCAT])
      await renderSettled()
      fireEvent.press(within(quick()).getByRole('button', { name: /^Diagnostic/ }))
      expect(router.push).toHaveBeenCalledWith('/practice/diagnostic')
    })

    it("Sprint opens the focus exam's prestart", async () => {
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      mockListPublishedBlueprints.mockResolvedValue([ACET, UPCAT])
      await renderSettled()
      fireEvent.press(within(quick()).getByRole('button', { name: 'Sprint, UPCAT · 30 min' }))
      expect(router.push).toHaveBeenCalledWith('/practice/exam/upcat')
    })

    it('Drill picks a UPCAT subtest when UPCAT is in focus', async () => {
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      await renderSettled()
      fireEvent.press(within(quick()).getByRole('button', { name: 'Drill, Pick a UPCAT subtest' }))
      fireEvent.press(screen.getByRole('button', { name: 'Reading Comprehension' }))
      expect(router.push).toHaveBeenCalledWith('/practice/upcat/Reading%20Comprehension?mode=quick')
    })

    it('Drill otherwise opens the weakest topic', async () => {
      mockUsePracticeData.mockReturnValue({
        ...emptyPracticeData,
        subjects: [{ id: 's1', name: 'Math' }],
        topicRows: [{ topic: { id: 't1', name: 'Fractions', subjectId: 's1' }, strength: 'Weak', cardCount: 5, lastPracticedAt: 1, accuracy: 30 }],
        topicIdsByListingSlug: { acet: ['t1'] },
      })
      mockFocusListings.push({ slug: 'acet', priority: 1, addedAt: 0, title: 'ACET', type: 'exam' })
      await renderSettled()
      fireEvent.press(within(quick()).getByRole('button', { name: 'Drill, Fractions' }))
      expect(router.push).toHaveBeenCalledWith('/practice/t1')
    })

    it('Mistakes shows the count and opens Mistakes mode', async () => {
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      mockCountOpenMistakes.mockResolvedValue(3)
      await renderSettled()
      fireEvent.press(within(quick()).getByRole('button', { name: 'Mistakes, 3 to retry' }))
      expect(router.push).toHaveBeenCalledWith('/practice/mistakes')
    })

    it('Mistakes with none yet still opens (to the empty state)', async () => {
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      await renderSettled()
      fireEvent.press(within(quick()).getByRole('button', { name: 'Mistakes, None yet' }))
      expect(router.push).toHaveBeenCalledWith('/practice/mistakes')
    })

    it('a failed count reads as unknown, never as an error', async () => {
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      jest.spyOn(console, 'warn').mockImplementationOnce(() => {})
      mockCountOpenMistakes.mockRejectedValue(new Error('db'))
      await renderSettled()
      expect(within(quick()).getByRole('button', { name: 'Mistakes, Retry what you missed' })).toBeTruthy()
    })
  })

  describe('header', () => {
    it('is titled Practice with the Profile avatar', async () => {
      await renderSettled()
      expect(screen.getByRole('header', { name: 'Practice' })).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: 'Profile' }))
      expect(router.push).toHaveBeenCalledWith('/profile')
    })

    it('opens search in a sheet and finds subjects, topics and mock exams', async () => {
      mockUsePracticeData.mockReturnValue({
        ...emptyPracticeData,
        subjects: [{ id: 's1', name: 'Algebra' }],
        topicRows: [{ topic: { id: 't1', name: 'Linear Equations', subjectId: 's1' }, strength: 'Weak', cardCount: 12, lastPracticedAt: null, accuracy: null }],
      })
      mockListPublishedBlueprints.mockResolvedValue([UPCAT])
      await renderSettled()
      fireEvent.press(screen.getByRole('button', { name: 'Search practice' }))
      const input = screen.getByPlaceholderText('Search subjects, topics, or mock exams')
      expect(screen.getByText(/Type to search/)).toBeTruthy()
      fireEvent.changeText(input, 'linear')
      fireEvent.press(screen.getByRole('button', { name: 'Topic: Linear Equations' }))
      expect(router.push).toHaveBeenCalledWith('/practice/t1')
    })

    it('says so when search finds nothing', async () => {
      await renderSettled()
      fireEvent.press(screen.getByRole('button', { name: 'Search practice' }))
      fireEvent.changeText(screen.getByPlaceholderText('Search subjects, topics, or mock exams'), 'zzz')
      expect(screen.getByText('No matches for “zzz”')).toBeTruthy()
    })
  })

  describe('next step', () => {
    it('offers the diagnostic to a brand-new student', async () => {
      await renderSettled()
      expect(screen.getByText('Find your starting point')).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: /^Take the diagnostic/ }))
      expect(router.push).toHaveBeenCalledWith('/practice/diagnostic')
    })

    it('no longer offers the diagnostic once it was taken: a short UPCAT drill instead', async () => {
      mockHasTakenDiagnostic.mockResolvedValue(true)
      await renderSettled()
      await waitFor(() => expect(screen.getByText('Keep your skills sharp')).toBeTruthy(), { timeout: 10_000 })
      expect(screen.queryByRole('button', { name: /^Take the diagnostic/ })).toBeNull()
      expect(mockHasTakenDiagnostic).toHaveBeenCalledWith(expect.anything(), 'upcat')
    })

    it('a UPCAT student with a weak subtest is sent to drill it', async () => {
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      mockSubtestAccuracy.mockResolvedValue([{ subtest: 'Science', pct: 80, answered: 20 }, { subtest: 'Mathematics', pct: 35, answered: 20 }])
      await renderSettled()
      await waitFor(() => expect(screen.getByText('Drill Mathematics')).toBeTruthy(), { timeout: 10_000 })
      fireEvent.press(screen.getByRole('button', { name: /^Start drill/ }))
      expect(router.push).toHaveBeenCalledWith('/practice/upcat/Mathematics?mode=quick')
    })

    describe('a DCAT-focused student never gets UPCAT screens', () => {
      const DCAT = { slug: 'dcat-dlsu', name: 'DLSU College Admission Test', acronym: 'DCAT', totalItems: 100, totalTimeMinutes: 90, items: 100, minutes: 90 }
      beforeEach(() => {
        mockFocusListings.push({ slug: 'dcat-dlsu', priority: 1, addedAt: 0, title: 'DCAT', type: 'exam' })
        // Weak UPCAT numbers from some old drills must not pull a DCAT student into UPCAT.
        mockSubtestAccuracy.mockResolvedValue([{ subtest: 'Mathematics', pct: 20, answered: 20 }])
      })
      const pushedUpcat = () => router.push.mock.calls.some(([h]: [string]) => /^\/practice\/upcat\/|^\/practice\/diagnostic$/.test(h))

      it("with review topics but no runnable mock, opens DCAT's practice chooser", async () => {
        mockHasReviewContent.mockResolvedValue(true)
        await renderSettled()
        await waitFor(() => expect(screen.getByText('Keep your DCAT practice going')).toBeTruthy(), { timeout: 10_000 })
        fireEvent.press(screen.getByRole('button', { name: /^Choose practice/ }))
        expect(router.push).toHaveBeenCalledWith('/practice/start/dcat-dlsu')
        expect(pushedUpcat()).toBe(false)
        expect(mockHasTakenDiagnostic).toHaveBeenCalledWith(expect.anything(), 'dcat-dlsu')
      })

      it('with nothing to practise yet, opens the DCAT page, not the UPCAT diagnostic', async () => {
        await renderSettled()
        await waitFor(() => expect(screen.getByText('DCAT practice is coming soon')).toBeTruthy(), { timeout: 10_000 })
        fireEvent.press(screen.getByRole('button', { name: /^Open exam page/ }))
        expect(router.push).toHaveBeenCalledWith('/listings/dcat-dlsu')
        expect(pushedUpcat()).toBe(false)
      })

      it('with a runnable DCAT blueprint, its mock leads (never a UPCAT step)', async () => {
        mockListPublishedBlueprints.mockResolvedValue([UPCAT, DCAT])
        await renderSettled()
        expect(screen.getByRole('button', { name: 'Begin the DCAT full mock' })).toBeTruthy()
        expect(screen.queryByTestId('next-step')).toBeNull()
        // Look at another ticket and the step is its own row again.
        fireEvent.press(screen.getByRole('radio', { name: 'UPCAT' }))
        expect(screen.getByText('Take a DCAT mock')).toBeTruthy()
        expect(screen.queryByText(/Drill Mathematics/)).toBeNull()
      })
    })

    it('leads with due cards when any are due', async () => {
      mockGetDueCounts.mockResolvedValue({ total: 7, byTopic: { t1: 7 } })
      await renderSettled()
      expect(screen.getByText('Review 7 due cards')).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: /^Start review/ }))
      expect(router.push).toHaveBeenCalledWith('/practice/due')
    })

    it('drills the weakest focus topic when nothing is due', async () => {
      mockUsePracticeData.mockReturnValue({
        ...emptyPracticeData,
        subjects: [{ id: 's1', name: 'Math' }],
        topicRows: [
          { topic: { id: 't1', name: 'Fractions', subjectId: 's1' }, strength: 'Weak', cardCount: 5, lastPracticedAt: 1, accuracy: 30 },
          { topic: { id: 't2', name: 'Ratios', subjectId: 's1' }, strength: 'Strong', cardCount: 5, lastPracticedAt: 1, accuracy: 90 },
        ],
        topicIdsByListingSlug: { upcat: ['t1', 't2'] },
      })
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      await renderSettled()
      expect(screen.getByText('Drill Fractions')).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: /^Start drill/ }))
      expect(router.push).toHaveBeenCalledWith('/practice/t1')
    })

    it('does not repeat the ticket when the next step is that mock', async () => {
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      mockListPublishedBlueprints.mockResolvedValue([ACET, UPCAT])
      await renderSettled()
      expect(primaryActions()).toEqual(['Begin the UPCAT full mock'])
      expect(screen.queryByText('Take a UPCAT mock')).toBeNull()
    })

    it('goes back to an unfinished mock before anything else', async () => {
      mockGetDueCounts.mockResolvedValue({ total: 4, byTopic: {} })
      mockPlan.value = { ...noPlan, items: [{ id: 1, kind: 'srs_review', refId: '', targetCount: 4, completedAt: null }] }
      mockRuns.resume = { slug: 'acet', title: 'ACET', answered: 2, total: 3, timed: true, sprint: false }
      await renderSettled()
      expect(screen.getByText('Finish your ACET mock')).toBeTruthy()
      expect(screen.getByText('2 of 3 answered. The clock is still running.')).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: /^Resume mock/ }))
      expect(router.push).toHaveBeenCalledWith('/practice/exam/acet?resume=1')
    })

    // F38: Today and Practice used to pick by different rules.
    it("shows the same step as Today while today's plan has something open", async () => {
      mockSubtestAccuracy.mockResolvedValue([{ subtest: 'Mathematics', pct: 20, answered: 20 }])
      mockPlan.value = { ...noPlan, items: [
        { id: 1, kind: 'srs_review', refId: '', targetCount: 15, completedAt: 9 },
        { id: 2, kind: 'mock_section', refId: 'acet', targetCount: 1, completedAt: null },
      ] }
      await renderSettled()
      expect(screen.getByText('Timed mock')).toBeTruthy()
      expect(screen.queryByText('Drill Mathematics')).toBeNull()
      fireEvent.press(screen.getByRole('button', { name: /^Start mock, Timed mock/ }))
      expect(router.push).toHaveBeenCalledWith('/practice/exam/acet')
    })

    // The tab stays mounted, so its numbers must not be the ones from before the task.
    it('never offers the task that was just finished', async () => {
      mockGetDueCounts.mockResolvedValue({ total: 7, byTopic: {} })
      mockPlan.value = { ...noPlan, items: [{ id: 1, kind: 'srs_review', refId: '', targetCount: 7, completedAt: null }] }
      await renderSettled()
      expect(screen.getByText('Review 7 due flashcards')).toBeTruthy()
      mockGetDueCounts.mockResolvedValue({ total: 0, byTopic: {} })
      mockPlan.value = { ...noPlan, items: [{ id: 1, kind: 'srs_review', refId: '', targetCount: 7, completedAt: 9 }] }
      await act(async () => { mockFocusCb.current?.() })
      expect(screen.queryByText(/Review 7 due/)).toBeNull()
      expect(screen.getByText('Find your starting point')).toBeTruthy()
    })

    it("still offers something once today's plan is done, or could not be read", async () => {
      mockPlan.value = { ...noPlan, items: [{ id: 1, kind: 'diagnostic', refId: '', targetCount: 1, completedAt: 9 }] }
      mockHasTakenDiagnostic.mockResolvedValue(true)
      await renderSettled()
      expect(screen.getByText('Keep your skills sharp')).toBeTruthy()
      mockPlan.value = { ...noPlan, error: true }
      screen.rerender(<PracticeScreen />)
      expect(screen.getByText('Keep your skills sharp')).toBeTruthy()
    })
  })

  describe('mock exams', () => {
    it('shows one mock card, focus exam first, with every mock behind See all', async () => {
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      mockListPublishedBlueprints.mockResolvedValue([ACET, UPCAT])
      await renderSettled()
      const section = screen.getByTestId('practice-mocks')
      expect(screen.getAllByTestId('practice-mock-card')).toHaveLength(1)
      const card = within(section).getByTestId('practice-mock-card')
      expect(within(card).getByText('UP College Admission Test')).toBeTruthy()
      expect(within(card).getByText('UPCAT')).toBeTruthy()
      expect(within(card).getByLabelText('180 items, 2.5 h')).toBeTruthy()
      fireEvent.press(within(card).getByRole('button', { name: 'Begin the UPCAT full mock' }))
      expect(router.push).toHaveBeenCalledWith('/practice/exam/upcat')
      fireEvent.press(within(section).getByRole('button', { name: 'See all' }))
      expect(router.push).toHaveBeenCalledWith('/practice/exam')
    })

    it('switches the card with the exam chips (a radiogroup)', async () => {
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      mockListPublishedBlueprints.mockResolvedValue([ACET, UPCAT])
      await renderSettled()
      const chips = screen.getByTestId('practice-exam-chips')
      const radios = within(chips).getAllByRole('radio')
      expect(radios.map(r => r.props.accessibilityLabel)).toEqual(['UPCAT', 'ACET'])
      expect(aria(radios[0], 'aria-checked')).toBe(true)
      fireEvent.press(radios[1]!)
      expect(within(screen.getByTestId('practice-mock-card')).getByText('Ateneo College Entrance Test')).toBeTruthy()
      expect(aria(within(chips).getAllByRole('radio')[1], 'aria-checked')).toBe(true)
    })

    it('says how far an unfinished mock is, and does not offer to resume one whose time ran out', async () => {
      mockListPublishedBlueprints.mockResolvedValue([UPCAT])
      mockRuns.value = new Map([['upcat', { answered: 2, total: 3, expired: false, sprint: false }]])
      await renderSettled()
      const card = screen.getByTestId('practice-mock-card')
      expect(within(card).getByText('2 of 3 answered')).toBeTruthy()
      fireEvent.press(within(card).getByRole('button', { name: 'Resume the UPCAT full mock' }))
      expect(router.push).toHaveBeenCalledWith('/practice/exam/upcat?resume=1')
      mockRuns.value = new Map([['upcat', { answered: 2, total: 3, expired: true, sprint: false }]])
      screen.rerender(<PracticeScreen />)
      expect(within(card).getByText('Time ran out, 2 of 3 answered')).toBeTruthy()
      expect(within(card).getByRole('button', { name: 'Open the UPCAT full mock' })).toBeTruthy()
    })

    it('shows an empty state when no mock is published yet', async () => {
      await renderSettled()
      expect(within(screen.getByTestId('practice-mocks')).getByText('No mock exams yet')).toBeTruthy()
    })

    it('shows a retryable error when mocks fail to load', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
      mockListPublishedBlueprints.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([UPCAT])
      await renderSettled()
      const section = screen.getByTestId('practice-mocks')
      expect(within(section).getByText("Couldn't load mock exams")).toBeTruthy()
      fireEvent.press(within(section).getByRole('button', { name: 'Try again' }))
      await act(async () => {})
      expect(within(screen.getByTestId('practice-mock-card')).getByText('UPCAT')).toBeTruthy()
      warn.mockRestore()
    })

    it('shows skeletons (announced once) while mocks load', async () => {
      mockListPublishedBlueprints.mockReturnValue(new Promise(() => {}))
      render(<PracticeScreen />)
      expect(within(screen.getByTestId('practice-mocks')).getByLabelText('Loading mock exams')).toBeTruthy()
    })
  })

  describe('subjects', () => {
    const data = {
      ...emptyPracticeData,
      subjects: [{ id: 's2', name: 'Science' }, { id: 's1', name: 'Algebra' }],
      topicRows: [
        { topic: { id: 't1', name: 'Linear', subjectId: 's1' }, strength: 'Review', cardCount: 12, lastPracticedAt: null, accuracy: null },
        { topic: { id: 't3', name: 'Quadratics', subjectId: 's1' }, strength: 'Review', cardCount: 4, lastPracticedAt: null, accuracy: null },
        { topic: { id: 't2', name: 'Cells', subjectId: 's2' }, strength: 'New', cardCount: 3, lastPracticedAt: null, accuracy: null },
      ],
    }

    it('lists subjects A–Z with topic count and readiness as a number', async () => {
      mockUsePracticeData.mockReturnValue(data)
      mockGetSubjectPct.mockResolvedValue([{ subject: 'Algebra', pct: 70, answered: 25 }])
      await renderSettled()
      const section = screen.getByTestId('practice-subjects')
      const rows = within(section).getAllByRole('button')
      expect(rows[0]!.props.accessibilityLabel).toBe('Algebra, 2 topics, ready 70%')
      // Too few answers = not started, never a 0% verdict.
      expect(rows[1]!.props.accessibilityLabel).toBe('Science, 1 topic, not practised yet')
      fireEvent.press(rows[0]!)
      expect(router.push).toHaveBeenCalledWith('/subjects/s1')
    })

    it('shows skeletons until practice data has loaded', async () => {
      mockUsePracticeData.mockReturnValue({ ...emptyPracticeData, loaded: false })
      await renderSettled()
      expect(within(screen.getByTestId('practice-subjects')).getByLabelText('Loading subjects')).toBeTruthy()
    })

    it('shows an empty state that points to Explore when there are no subjects', async () => {
      await renderSettled()
      const section = screen.getByTestId('practice-subjects')
      expect(within(section).getByText('No subjects on this device yet')).toBeTruthy()
      fireEvent.press(within(section).getByRole('button', { name: 'Choose an exam' }))
      expect(router.push).toHaveBeenCalledWith('/(tabs)/explore')
    })

    it('shows a retryable error when readiness fails to load', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
      mockUsePracticeData.mockReturnValue(data)
      mockGetSubjectPct.mockRejectedValueOnce(new Error('db'))
      await renderSettled()
      const section = screen.getByTestId('practice-subjects')
      expect(within(section).getByText("Couldn't load your subjects")).toBeTruthy()
      fireEvent.press(within(section).getByRole('button', { name: 'Try again' }))
      await act(async () => {})
      expect(within(screen.getByTestId('practice-subjects')).getByText('Algebra')).toBeTruthy()
      warn.mockRestore()
    })
  })

  describe('decks', () => {
    it('lists saved decks with a due count, and opens one', async () => {
      mockDecks.push({ id: 'deck1', name: 'My Deck', topicIds: ['t1', 't2'], createdAt: 0 })
      mockGetDueCounts.mockResolvedValue({ total: 5, byTopic: { t1: 3, t2: 2 } })
      await renderSettled()
      const section = screen.getByTestId('practice-decks')
      expect(within(section).getByText('My Deck')).toBeTruthy()
      expect(within(section).getByText('5 due')).toBeTruthy()
      fireEvent.press(within(section).getByText('My Deck'))
      expect(router.push).toHaveBeenCalledWith('/practice/deck/deck1')
    })

    it('deletes a deck only after confirming', async () => {
      const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
      mockDecks.push({ id: 'deck1', name: 'My Deck', topicIds: ['t1'], createdAt: 0 })
      await renderSettled()
      fireEvent.press(screen.getByRole('button', { name: 'Delete My Deck' }))
      expect(mockDeleteDeck).not.toHaveBeenCalled()
      const buttons = alertSpy.mock.calls[0]![2] as { text: string; onPress?: () => void }[]
      await act(async () => { buttons.find(b => b.text === 'Delete')!.onPress!() })
      expect(mockDeleteDeck).toHaveBeenCalledWith('deck1')
      alertSpy.mockRestore()
    })

    it('shows no due badge on a deck with nothing due', async () => {
      mockDecks.push({ id: 'deck1', name: 'My Deck', topicIds: ['t1'], createdAt: 0 })
      await renderSettled()
      expect(within(screen.getByTestId('practice-decks')).queryByText(/due$/)).toBeNull()
    })

    it('explains decks when there are none, with a way to make one', async () => {
      await renderSettled()
      const section = screen.getByTestId('practice-decks')
      expect(within(section).getByRole('button', { name: 'New deck' })).toBeTruthy()
      expect(within(section).getByText('Group topics to review together.')).toBeTruthy()
    })

    it('creates a deck in a two-step sheet', async () => {
      mockUsePracticeData.mockReturnValue({
        ...emptyPracticeData,
        subjects: [{ id: 's1', name: 'Algebra' }],
        topicRows: [{ topic: { id: 't1', name: 'Linear Equations', subjectId: 's1' }, strength: 'Weak', cardCount: 12, lastPracticedAt: null, accuracy: null }],
      })
      await renderSettled()
      fireEvent.press(screen.getByRole('button', { name: 'New deck' }))
      fireEvent.changeText(screen.getByPlaceholderText('e.g. UPCAT Science finals'), 'Finals')
      fireEvent.press(screen.getByRole('button', { name: 'Next: pick topics' }))
      fireEvent.press(screen.getByRole('checkbox', { name: 'Linear Equations, 12 cards' }))
      await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Create deck' })) })
      expect(mockCreateDeck).toHaveBeenCalledWith('Finals', ['t1'])
    })
  })

  describe('tools', () => {
    const upcatFocus = () => mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })

    it.each([
      ['Estimated Admission Score', '/estimator'],
      ['Notes', '/notes'],
      ['Requirements', '/requirements'],
    ])('opens %s', async (name, href) => {
      upcatFocus()
      await renderSettled()
      fireEvent.press(within(screen.getByTestId('practice-tools')).getByText(name))
      expect(router.push).toHaveBeenCalledWith(href)
    })

    it('frames the admission score as an estimate', async () => {
      upcatFocus()
      await renderSettled()
      expect(within(screen.getByTestId('practice-tools')).getByText(/based on historical cutoffs/)).toBeTruthy()
    })

    // P4: the estimator is UPCAT-only, so its row shows only when UPCAT is in focus.
    it('hides the Estimated Admission Score unless UPCAT is in focus', async () => {
      mockFocusListings.push({ slug: 'acet', priority: 1, addedAt: 0, title: 'ACET', type: 'exam' })
      await renderSettled()
      const tools = screen.getByTestId('practice-tools')
      expect(within(tools).queryByText('Estimated Admission Score')).toBeNull()
      expect(within(tools).getByText('Notes')).toBeTruthy()
    })

    it('keeps it hidden until focus has loaded (no flicker)', async () => {
      upcatFocus()
      mockFocusLoaded.value = false
      await renderSettled()
      expect(within(screen.getByTestId('practice-tools')).queryByText('Estimated Admission Score')).toBeNull()
    })
  })

  describe('focus and duplication', () => {
    it('has no primary action without a mock, and no duplicated readiness blocks', async () => {
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      await renderSettled()
      for (const gone of ['Subject readiness', 'My Focus', 'AI Study Feedback', 'Recommended']) {
        expect(screen.queryByText(gone)).toBeNull()
      }
      expect(primaryActions()).toEqual([])
      expect(screen.getByRole('button', { name: /^Take the diagnostic, Find your starting point/ })).toBeTruthy()
    })
  })

  // The mock ticket (the one primary action), the slim next step, the 2×2 ways to practise and subjects with a thin mastery bar.
  describe('iOS redesign P4', () => {
    it('the mock ticket is the ONE primary action and comes first', async () => {
      mockGetDueCounts.mockResolvedValue({ total: 7, byTopic: {} })
      mockFocusListings.push({ slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' })
      mockListPublishedBlueprints.mockResolvedValue([ACET, UPCAT])
      await renderSettled()
      expect(primaryActions()).toEqual(['Begin the UPCAT full mock'])
      const ids = screen.root.findAll((n: any) => typeof n.type === 'string' && typeof n.props.testID === 'string').map((n: any) => n.props.testID)
      const order = ['practice-mocks', 'next-step', 'practice-quick-start', 'practice-subjects'].map(id => ids.indexOf(id))
      expect(order).toEqual([...order].sort((x, y) => x - y))
      expect(order[0]).toBeGreaterThanOrEqual(0)
    })

    it('ways to practise are white 18pt tiles, never maroon', async () => {
      await renderSettled()
      const flat = (n: any) => Object.assign({}, ...[n.props.style].flat(Infinity).filter(Boolean))
      for (const tile of within(screen.getByTestId('practice-quick-start')).getAllByRole('button')) {
        expect(flat(tile).borderRadius).toBe(18)
        expect(flat(tile).backgroundColor).toBe('#ffffff')
        expect(flat(tile).minHeight).toBeGreaterThanOrEqual(44)
      }
    })

    it('subjects show a thin 4pt mastery bar and a tabular percent, New when unpractised', async () => {
      mockUsePracticeData.mockReturnValue({
        ...emptyPracticeData,
        subjects: [{ id: 's1', name: 'Algebra' }, { id: 's2', name: 'Science' }],
        topicRows: [
          { topic: { id: 't1', name: 'Linear Equations', subjectId: 's1' }, cardCount: 12, accuracy: 70, strength: 'Strong' },
          { topic: { id: 't2', name: 'Cells', subjectId: 's2' }, cardCount: 4, accuracy: null, strength: 'New' },
        ],
      })
      mockGetSubjectPct.mockResolvedValue([{ subject: 'Algebra', pct: 70 }])
      await renderSettled()
      const section = screen.getByTestId('practice-subjects')
      const bar = await within(section).findByRole('progressbar', { name: 'Algebra readiness' }, { includeHiddenElements: true } as never)
      expect(Object.assign({}, ...[bar.props.style].flat(Infinity).filter(Boolean)).height).toBe(4)
      const pct = within(section).getByText('70%')
      expect(Object.assign({}, ...[pct.props.style].flat(Infinity).filter(Boolean)).fontVariant).toEqual(['tabular-nums'])
      expect(within(section).getByText('New')).toBeTruthy()
    })
  })
})
