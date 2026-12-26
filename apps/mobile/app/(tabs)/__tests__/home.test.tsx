import React from 'react'
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react-native'
import { waitForSheetExit } from '../../../test-utils/sheet'
import HomeScreen from '../index'
import { aria } from '../../../test-utils/aria'
import { lightTheme } from '../../../theme/tokens'
import { eyebrowDate } from '../../../components/home/TodayHeader'
import { examTileDate } from '../../../components/home/TodayTiles'

// Redesign M2 (direction C, "One Next Step"), in the iOS language since P4:
// Today answers "what should I do now?" first. The order is fixed by the
// owner (2026-10-13): the wide next-step tile (the screen's only primary
// action), a tile per focus exam and the streak, today's plan, then Coming up.
// Readiness moved to Progress, scholarships and quick links to Explore, the
// estimator entry to Practice, and settings into Profile.

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: () => true,
}))

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))

jest.mock('expo-constants', () => ({
  default: { executionEnvironment: 'bare' },
}))

jest.mock('@lineiconshq/react-native-lineicons', () => ({
  Lineicons: () => null,
}))

// Breakpoint is controllable per test (390 phone by default; 1440 desktop).
const mockBp = { value: 'compact' as 'compact' | 'medium' | 'expanded' }
jest.mock('../../../hooks/useBreakpoint', () => {
  const actual = jest.requireActual('../../../hooks/useBreakpoint')
  return { ...actual, useBreakpoint: () => mockBp.value }
})

// Controlled admissions rows — override per-test via mockAdmissionsRows.
const mockAdmissionsRows = { value: [] as any[], fail: false }

// One db object for the whole run (like the real hook): effects keyed on it must not re-run every render.
jest.mock('../../../hooks/useDb', () => {
  const db = {
    insert: jest.fn().mockReturnValue({ values: jest.fn().mockResolvedValue(undefined) }),
    update: jest.fn().mockReturnValue({ set: jest.fn().mockReturnValue({ where: jest.fn().mockResolvedValue(undefined) }) }),
    select: jest.fn().mockReturnValue({
      from: jest.fn().mockImplementation(() => (mockAdmissionsRows.fail
        ? Promise.reject(new Error('offline'))
        : Promise.resolve(mockAdmissionsRows.value))),
      where: jest.fn().mockReturnValue({ limit: jest.fn().mockResolvedValue([]) }),
    }),
  }
  return { useDb: () => db }
})

jest.mock('../../../services/notifications', () => ({
  requestNotificationPermissions: jest.fn().mockResolvedValue(true),
  cancelCountdownNotifications: jest.fn().mockResolvedValue(undefined),
  scheduleNoteReminder: jest.fn().mockResolvedValue(undefined),
  cancelNoteReminder: jest.fn().mockResolvedValue(undefined),
}))

jest.mock('../../../services/sync', () => ({ syncOnLaunch: jest.fn().mockResolvedValue(undefined) }))
// Reads its own settings row (covered in components/home/__tests__/ScholarshipProfilePrompt.test.tsx).
jest.mock('../../../components/home/ScholarshipProfilePrompt', () => ({ ScholarshipProfilePrompt: () => null }))

const mockUseHomeStats = jest.fn()
jest.mock('../../../hooks/useHomeStats', () => ({
  useHomeStats: () => mockUseHomeStats(),
}))

const mockAddListing = jest.fn().mockResolvedValue(undefined)
jest.mock('../../../hooks/useFocusListings', () => ({
  useFocusListings: () => ({
    focusListings: [],
    addListing: mockAddListing,
    removeListing: jest.fn(),
    moveListing: jest.fn(),
    isInFocus: () => false,
    getPriority: () => null,
    refresh: jest.fn().mockResolvedValue(undefined),
  }),
}))

const mockUsePracticeData = jest.fn()
jest.mock('../../../hooks/usePracticeData', () => ({
  usePracticeData: () => mockUsePracticeData(),
}))

// Review content comes from the DB (services/practiceSignals.hasReviewContent), the same source
// the listing, school and diagnostic pages use.
const mockReviewContentSlugs = jest.fn()
jest.mock('../../../services/practiceSignals', () => ({
  reviewContentSlugs: (...a: any[]) => mockReviewContentSlugs(...a),
}))

const mockUseHomeCatalog = jest.fn()
jest.mock('../../../hooks/useHomeCatalog', () => ({
  useHomeCatalog: () => mockUseHomeCatalog(),
}))

const mockToggle = jest.fn()
const mockSetHour = jest.fn()
const mockToggleWeekly = jest.fn()
const mockBlocked = { value: false }
jest.mock('../../../hooks/useNotifications', () => ({
  useNotifications: () => ({
    enabled: true, blocked: mockBlocked.value, ready: true, schedule: jest.fn(), toggle: mockToggle,
    dailyReminderHour: 18, weeklySummaryEnabled: false, setReminderHour: mockSetHour, toggleWeeklySummary: mockToggleWeekly,
  }),
}))

const mockResume = { value: null as any }
jest.mock('../../../hooks/useUnfinishedMocks', () => ({
  useUnfinishedMocks: () => ({ runs: new Map(), resume: mockResume.value, refresh: jest.fn() }),
}))

const mockUseStudyPlan = jest.fn()
jest.mock('../../../hooks/useStudyPlan', () => ({
  useStudyPlan: () => mockUseStudyPlan(),
}))

const DAY = 86_400_000
// Noon (Manila) N calendar days ahead. "now + N days" crosses Manila midnight near
// the end/start of a day and shows an off-by-one countdown.
const manilaNoonInDays = (days: number) => {
  const MANILA = 8 * 3_600_000
  const todayStart = Math.floor((Date.now() + MANILA) / DAY) * DAY - MANILA
  return todayStart + days * DAY + 12 * 3_600_000
}

const emptyStudyPlan = {
  items: [] as any[],
  loading: false,
  error: false,
  allDone: false,
  tomorrowItemCount: 0,
  markComplete: jest.fn().mockResolvedValue(undefined),
  markIncomplete: jest.fn().mockResolvedValue(undefined),
  refresh: jest.fn().mockResolvedValue(undefined),
}

const emptyPracticeData = {
  subjects: [{ id: 's-math', name: 'Math' }],
  topicRows: [{ topic: { id: 't1', name: 'Algebra', subjectId: 's-math' }, accuracy: null }],
  recommendedTopics: [],
  totalCards: 0,
  cardCountByTopic: {},
  topicIdsByListingSlug: {},
  loaded: true,
  refresh: jest.fn().mockResolvedValue(undefined),
}

const emptyStats = {
  listing: null,
  daysLeft: null,
  todayAccuracy: null,
  streakDays: 0,
  weakTopics: [],
  firstTopicId: null,
  fullName: 'Student',
  importantDayIndices: [],
  practiceDayIndices: [],
  focusedListings: [] as any[],
  noteReminders: [],
  listingAccuracy: {},
  loading: false,
  error: false,
  refresh: jest.fn().mockResolvedValue(undefined),
}

const emptyCatalog = {
  examListings: [] as Array<{ slug: string; title: string; examDate: number | null }>,
  blueprintSlugs: [] as string[],
  blueprintInfo: new Map<string, { acronym: string; name: string }>(),
  listingMockBest: new Map<string, number>(),
  loaded: true,
  error: false,
  refresh: jest.fn().mockResolvedValue(undefined),
}

const planItem = (o: Partial<{ id: number; kind: string; refId: string; targetCount: number; completedAt: number | null }> = {}) => ({
  id: 1, kind: 'topic_practice', refId: 't1', targetCount: 10, completedAt: null, ...o,
})

const flatStyle = (node: any) =>
  [node.props.style].flat(Infinity).reduce((a: any, st: any) => (st && typeof st === 'object' ? { ...a, ...st } : a), {})

/** Every rendered element filled with the maroon accent: primary buttons. */
function maroonFills(): number {
  let n = 0
  const walk = (node: any): void => {
    if (node == null || typeof node === 'string') return
    if (Array.isArray(node)) { node.forEach(walk); return }
    if (flatStyle(node).backgroundColor === lightTheme.accent) n++
    if (node.children) walk(node.children)
  }
  walk(screen.toJSON())
  return n
}

const MANILA_MS = 8 * 3_600_000
const todayIndex = () => Math.floor((Date.now() + MANILA_MS) / DAY)

function allText(): string[] {
  const texts: string[] = []
  const walk = (node: any): void => {
    if (node == null) return
    if (typeof node === 'string') { texts.push(node); return }
    if (Array.isArray(node)) { node.forEach(walk); return }
    if (node.children) walk(node.children)
  }
  walk(screen.toJSON())
  return texts
}

describe('Today', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockBp.value = 'compact'
    mockUseHomeStats.mockReturnValue(emptyStats)
    mockUsePracticeData.mockReturnValue(emptyPracticeData)
    mockUseHomeCatalog.mockReturnValue(emptyCatalog)
    mockReviewContentSlugs.mockReset().mockResolvedValue(new Set())
    mockUseStudyPlan.mockReturnValue(emptyStudyPlan)
    mockResume.value = null
    mockAdmissionsRows.value = []
    mockAdmissionsRows.fail = false
  })

  // ── Header ────────────────────────────────────────────────────────────────
  describe('header', () => {
    it('greets the student by first name in the large title, as the screen heading', () => {
      mockUseHomeStats.mockReturnValue({ ...emptyStats, fullName: 'Ana Reyes' })
      render(<HomeScreen />)
      expect(screen.getByText('Ana')).toBeTruthy()
      expect(screen.getByRole('header', { name: /^Good (morning|afternoon|evening), Ana$/ })).toBeTruthy()
    })

    it('shows the date as an uppercase footnote eyebrow ("Sunday, 12 October")', () => {
      render(<HomeScreen />)
      const flat = flatStyle(screen.getByText(eyebrowDate(new Date())))
      expect(flat.textTransform).toBe('uppercase')
      expect(flat.fontSize).toBe(13)
      expect(flat.color).toBe(lightTheme.textSecondary)
    })

    it('the avatar opens Profile; Settings now lives in Profile, not on Today', () => {
      const { router } = require('expo-router')
      render(<HomeScreen />)
      fireEvent.press(screen.getByRole('button', { name: 'Profile' }))
      expect(router.push).toHaveBeenCalledWith('/profile')
      expect(screen.queryByRole('button', { name: 'Settings' })).toBeNull()
    })

    it('ends with the tagline', () => {
      render(<HomeScreen />)
      expect(screen.getByText('Para sa mga Iskolar ng Bayan')).toBeTruthy()
    })
  })

  // ── Study reminders sheet (was a hand-rolled Modal) ───────────────────────
  describe('study reminders', () => {
    it('opens a Sheet with a labelled switch and plain-text reminder rows', () => {
      render(<HomeScreen />)
      expect(screen.queryByText('Daily practice reminder')).toBeNull()
      fireEvent.press(screen.getByRole('button', { name: 'Study reminders' }))
      expect(screen.getByRole('header', { name: 'Study reminders' })).toBeTruthy()
      expect(screen.getByText('Daily practice reminder')).toBeTruthy()
      expect(screen.getByText('Exam and deadline countdowns')).toBeTruthy()
      const sw = screen.getByRole('switch', { name: 'Send study reminders' })
      expect(aria(sw, 'aria-checked')).toBe(true)
      fireEvent.press(sw)
      expect(mockToggle).toHaveBeenCalled()
    })

    it('shows the hour and the weekly setting as saved, and changes them here', () => {
      render(<HomeScreen />)
      fireEvent.press(screen.getByRole('button', { name: 'Study reminders' }))
      expect(screen.getByText('6:00 PM')).toBeTruthy()
      expect(screen.queryByText(/9:00 AM|naming your next step/)).toBeNull()
      fireEvent(screen.getByRole('adjustable', { name: 'Daily reminder time' }), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
      expect(mockSetHour).toHaveBeenCalledWith(19, expect.anything())
      const weekly = screen.getByRole('switch', { name: 'Weekly weak-areas reminder' })
      expect(aria(weekly, 'aria-checked')).toBe(false)
      fireEvent.press(weekly)
      expect(mockToggleWeekly).toHaveBeenCalled()
    })

    it('says why and opens the phone settings when notifications are not allowed', () => {
      const { Linking } = require('react-native')
      const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined)
      mockBlocked.value = true
      render(<HomeScreen />)
      fireEvent.press(screen.getByRole('button', { name: 'Study reminders' }))
      fireEvent.press(screen.getByRole('button', { name: 'Open Settings' }))
      expect(open).toHaveBeenCalled()
      mockBlocked.value = false
      open.mockRestore()
    })

    it('closes from the Sheet close button', async () => {
      render(<HomeScreen />)
      fireEvent.press(screen.getByRole('button', { name: 'Study reminders' }))
      fireEvent.press(screen.getByRole('button', { name: 'Close' }))
      // The sheet animates out before it unmounts (iOS redesign P3).
      await waitForSheetExit()
      expect(screen.queryByText('Daily practice reminder')).toBeNull()
    })
  })

  // ── Hero: your next step ──────────────────────────────────────────────────
  describe('one next step', () => {
    it('is the first section and names the first plan item that is not done, with a time estimate', () => {
      mockUseStudyPlan.mockReturnValue({
        ...emptyStudyPlan,
        items: [
          planItem({ id: 1, kind: 'srs_review', targetCount: 4, completedAt: 5 }),
          planItem({ id: 2 }),
          planItem({ id: 3, kind: 'diagnostic', refId: '' }),
        ],
      })
      render(<HomeScreen />)
      const hero = screen.getByTestId('next-step')
      expect(within(hero).getByRole('header', { name: 'Next' })).toBeTruthy()
      expect(within(hero).getByText('Practice Algebra')).toBeTruthy()
      expect(within(hero).getByText('About 10 min')).toBeTruthy()
      // The day's progress lives on the plan group's header.
      expect(screen.getByLabelText('1 of 3 done')).toBeTruthy()
    })

    it('is a white 22pt card with the small shadow', () => {
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, items: [planItem()] })
      render(<HomeScreen />)
      expect(flatStyle(screen.getByTestId('next-step'))).toMatchObject({
        backgroundColor: lightTheme.surface, borderRadius: 22, boxShadow: lightTheme.shadowSm,
      })
    })

    it('carries the only filled maroon button on the screen', async () => {
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, items: [planItem(), planItem({ id: 2, kind: 'srs_review' })] })
      mockUseHomeStats.mockReturnValue({
        ...emptyStats,
        focusedListings: [{ slug: 'upcat', priority: 1, title: 'UPCAT 2027', type: 'exam', examDate: manilaNoonInDays(20), deadline: null }],
      })
      render(<HomeScreen />)
      await act(async () => {})
      expect(maroonFills()).toBe(1)
      const hero = screen.getByTestId('next-step')
      expect(within(hero).getByRole('button', { name: 'Start practice, Practice Algebra' })).toBeTruthy()
    })

    // One primary action per screen, in every state of the hero.
    it.each([
      ['task', { ...emptyStudyPlan, items: [planItem()] }],
      ['loading', { ...emptyStudyPlan, loading: true }],
      ['error', { ...emptyStudyPlan, error: true }],
      ['complete', { ...emptyStudyPlan, tomorrowItemCount: 2, items: [planItem({ completedAt: 9 })] }],
      ['empty', emptyStudyPlan],
    ])('never shows more than one filled maroon button (%s)', async (_state, plan) => {
      mockUseStudyPlan.mockReturnValue(plan)
      mockUseHomeStats.mockReturnValue({
        ...emptyStats,
        focusedListings: [{ slug: 'upcat', priority: 1, title: 'UPCAT 2027', type: 'exam', examDate: manilaNoonInDays(20), deadline: null }],
      })
      render(<HomeScreen />)
      await act(async () => {})
      expect(maroonFills()).toBeLessThanOrEqual(1)
    })

    it('has the one primary action, which opens that task', () => {
      const { router } = require('expo-router')
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, items: [planItem({ id: 2 })] })
      render(<HomeScreen />)
      fireEvent.press(screen.getByRole('button', { name: 'Start practice, Practice Algebra' }))
      expect(router.push).toHaveBeenCalledWith('/practice/t1')
    })

    it('shows a busy skeleton while the plan loads', () => {
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, loading: true })
      render(<HomeScreen />)
      expect(screen.getByLabelText('Loading your next step')).toBeTruthy()
    })

    it('shows an error with a retry when the plan fails to load', () => {
      const refresh = jest.fn()
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, error: true, refresh })
      render(<HomeScreen />)
      expect(screen.getByText("Couldn't load today's plan")).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
      expect(refresh).toHaveBeenCalled()
    })

    it('says a finished plan is done, and how much there is tomorrow', () => {
      mockUseStudyPlan.mockReturnValue({
        ...emptyStudyPlan, allDone: true, tomorrowItemCount: 2, items: [planItem({ completedAt: 9 })],
      })
      render(<HomeScreen />)
      expect(screen.getByRole('header', { name: 'Done for today' })).toBeTruthy()
      expect(screen.queryByText(/Tapos na/)).toBeNull()
      expect(screen.getByText('2 items tomorrow')).toBeTruthy()
    })

    it('says nothing about tomorrow when nothing is due then', () => {
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, allDone: true, items: [planItem({ completedAt: 9 })] })
      render(<HomeScreen />)
      expect(screen.getByText('Done for today')).toBeTruthy()
      expect(within(screen.getByTestId('next-step')).queryByText(/tomorrow/i)).toBeNull()
    })

    it('offers extra practice when nothing is due', () => {
      const { router } = require('expo-router')
      render(<HomeScreen />)
      expect(screen.getByText('Nothing due right now')).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: 'Practice anyway' }))
      expect(router.push).toHaveBeenCalledWith('/(tabs)/practice')
    })
  })

  // ── Today's plan checklist ────────────────────────────────────────────────
  describe("today's plan", () => {
    it('shows an "N of M" count beside its title', () => {
      mockUseStudyPlan.mockReturnValue({
        ...emptyStudyPlan,
        items: [planItem({ id: 1, completedAt: 5 }), planItem({ id: 2 }), planItem({ id: 3, kind: 'diagnostic' })],
      })
      render(<HomeScreen />)
      expect(screen.getByText('1 of 3')).toBeTruthy()
    })

    it('each check circle is a checkbox with its checked state, and a done row is struck through', () => {
      mockUseStudyPlan.mockReturnValue({
        ...emptyStudyPlan,
        items: [planItem({ id: 1, kind: 'srs_review', targetCount: 3, completedAt: 5 }), planItem({ id: 2 })],
      })
      render(<HomeScreen />)
      const boxes = screen.getAllByRole('checkbox')
      expect(boxes).toHaveLength(2)
      expect(boxes.map(b => aria(b, 'aria-checked'))).toEqual([true, false])
      const flat = flatStyle(within(screen.getByTestId('todays-plan')).getByText('Review 3 due flashcards'))
      expect(flat.textDecorationLine).toBe('line-through')
      expect(flat.color).toBe(lightTheme.textSecondary)
    })

    it('tapping a done item takes the tick back', () => {
      const markComplete = jest.fn()
      const markIncomplete = jest.fn().mockResolvedValue(true)
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, markComplete, markIncomplete, items: [planItem({ id: 1, completedAt: 5 })] })
      render(<HomeScreen />)
      fireEvent.press(screen.getByRole('button', { name: "Today's plan, 1 of 1 done" }))
      const box = screen.getByRole('checkbox', { name: 'Practice Algebra' })
      expect(aria(box, 'aria-checked')).toBe(true)
      fireEvent.press(box)
      expect(markIncomplete).toHaveBeenCalledWith(1)
      expect(markComplete).not.toHaveBeenCalled()
    })

    it('folds a finished plan into one line that opens again', () => {
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, items: [planItem({ id: 1, completedAt: 5 })] })
      render(<HomeScreen />)
      const fold = () => screen.getByRole('button', { name: "Today's plan, 1 of 1 done" })
      expect(aria(fold(), 'aria-expanded')).toBe(false)
      expect(screen.queryByRole('checkbox')).toBeNull()
      fireEvent.press(fold())
      expect(aria(fold(), 'aria-expanded')).toBe(true)
      expect(screen.getByRole('checkbox', { name: 'Practice Algebra' })).toBeTruthy()
    })

    it('keeps the list open when the last item is ticked here, so it can be taken back', async () => {
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, items: [planItem({ id: 1 })] })
      render(<HomeScreen />)
      await act(async () => { fireEvent.press(screen.getByRole('checkbox', { name: 'Practice Algebra' })) })
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, items: [planItem({ id: 1, completedAt: 5 })] })
      screen.rerender(<HomeScreen />)
      expect(aria(screen.getByRole('checkbox', { name: 'Practice Algebra' }), 'aria-checked')).toBe(true)
    })

    it('announces politely when a check-off could not be saved', async () => {
      const { AccessibilityInfo } = require('react-native')
      const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
      const markComplete = jest.fn().mockResolvedValue(false)
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, markComplete, items: [planItem({ id: 2 })] })
      render(<HomeScreen />)
      await act(async () => { fireEvent.press(screen.getByRole('checkbox', { name: 'Practice Algebra' })) })
      expect(markComplete).toHaveBeenCalledWith(2)
      expect(announce).toHaveBeenCalledWith("Couldn't save. Try again.")
      const status = screen.getByText("Couldn't save. Try again.")
      expect(status.props.accessibilityLiveRegion).toBe('polite')
      announce.mockRestore()
    })

    it('says nothing when the check-off saved', async () => {
      const markComplete = jest.fn().mockResolvedValue(true)
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, markComplete, items: [planItem({ id: 2 })] })
      render(<HomeScreen />)
      await act(async () => { fireEvent.press(screen.getByRole('checkbox', { name: 'Practice Algebra' })) })
      expect(screen.queryByText("Couldn't save. Try again.")).toBeNull()
    })

    it('lists every item with a real checkbox that marks it done', () => {
      const markComplete = jest.fn()
      mockUseStudyPlan.mockReturnValue({
        ...emptyStudyPlan,
        markComplete,
        items: [planItem({ id: 1, kind: 'srs_review', targetCount: 3, completedAt: 5 }), planItem({ id: 2 })],
      })
      render(<HomeScreen />)
      expect(screen.getByRole('header', { name: "Today's plan" })).toBeTruthy()
      const done = screen.getByRole('checkbox', { name: 'Review 3 due flashcards' })
      expect(aria(done, 'aria-checked')).toBe(true)
      fireEvent.press(screen.getByRole('checkbox', { name: 'Practice Algebra' }))
      expect(markComplete).toHaveBeenCalledWith(2)
    })

    it('a plan row opens its task', () => {
      const { router } = require('expo-router')
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, items: [planItem({ id: 2, kind: 'mock_section', refId: 'upcat' })] })
      render(<HomeScreen />)
      fireEvent.press(screen.getByRole('button', { name: 'Timed mock, A full, timed dress rehearsal for the real exam' }))
      expect(router.push).toHaveBeenCalledWith('/practice/exam/upcat')
    })

    it('is hidden while there is no plan (the hero already covers that)', () => {
      render(<HomeScreen />)
      expect(screen.queryByRole('header', { name: "Today's plan" })).toBeNull()
    })
  })

  // ── Tiles: one per focus exam, and the streak ───────────────────────────────────
  describe('exam countdowns', () => {
    const two = [
      { slug: 'acet', priority: 2, title: 'ACET 2027', type: 'exam', examDate: manilaNoonInDays(40), deadline: null },
      { slug: 'upcat', priority: 1, title: 'UPCAT 2027', type: 'exam', examDate: manilaNoonInDays(10), deadline: null },
    ]

    it('shows a tile per dated focused exam, soonest first, with a tabular day count and its date', () => {
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: two })
      render(<HomeScreen />)
      const tiles = within(screen.getByTestId('today-tiles')).getAllByTestId(/^exam-tile-/)
      const upcatDate = examTileDate(two[1]!.examDate)
      const acetDate = examTileDate(two[0]!.examDate)
      expect(tiles.map(t => t.props.accessibilityLabel)).toEqual([
        `UPCAT 2027, 10 days to go, ${upcatDate}`,
        `ACET 2027, 40 days to go, ${acetDate}`,
      ])
      const flat = flatStyle(within(screen.getByTestId('exam-tile-upcat')).getByText('10'))
      expect(flat.fontVariant).toEqual(['tabular-nums'])
      expect(flat.fontSize).toBe(34)
      // A calm footnote date line on each tile.
      const date = flatStyle(within(screen.getByTestId('exam-tile-upcat')).getByText(upcatDate))
      expect(date).toMatchObject({ fontSize: 13, color: lightTheme.textSecondary })
    })

    it('formats the tile date short, day before month ("Sat, 9 Aug")', () => {
      expect(examTileDate(Date.UTC(2026, 7, 8))).toBe('Sat, 8 Aug')
    })

    it('shows every dated exam: none is hidden behind a cap', () => {
      const six = [1, 2, 3, 4, 5, 6].map(i => ({
        slug: `e${i}`, priority: i, title: `Exam ${i}`, type: 'exam', examDate: manilaNoonInDays(i * 10), deadline: null,
      }))
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: six })
      render(<HomeScreen />)
      expect(within(screen.getByTestId('today-tiles')).getAllByTestId(/^exam-tile-/)).toHaveLength(6)
    })

    it('reads "Today" on exam day', () => {
      mockUseHomeStats.mockReturnValue({
        ...emptyStats,
        focusedListings: [{ slug: 'upcat', priority: 1, title: 'UPCAT 2027', type: 'exam', examDate: manilaNoonInDays(0), deadline: null }],
      })
      render(<HomeScreen />)
      const tile = screen.getByTestId('exam-tile-upcat')
      expect(within(tile).getByText('Today')).toBeTruthy()
      expect(tile.props.accessibilityLabel).toMatch(/^UPCAT 2027, today, /)
    })

    it('a tile opens its listing', () => {
      const { router } = require('expo-router')
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: two })
      render(<HomeScreen />)
      fireEvent.press(screen.getByTestId('exam-tile-upcat'))
      expect(router.push).toHaveBeenCalledWith('/listings/upcat')
    })

    it('shows no pace line (owner decision: no real pace data yet)', () => {
      const today = todayIndex()
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: two, practiceDayIndices: [today, today - 1] })
      render(<HomeScreen />)
      const text = allText().join(' ')
      expect(text).not.toMatch(/on pace|to catch up|behind/i)
    })

    it('shows the acronym when the exam has one, and speaks the full title too', () => {
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [{ ...two[1]!, title: 'University of the Philippines College Admission Test' }] })
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, blueprintInfo: new Map([['upcat', { acronym: 'UPCAT', name: 'x' }]]) })
      render(<HomeScreen />)
      const tile = screen.getByTestId('exam-tile-upcat')
      expect(within(tile).getByText('UPCAT')).toBeTruthy()
      expect(tile.props.accessibilityLabel).toMatch(/^UPCAT, University of the Philippines College Admission Test, 10 days to go, /)
    })

    it('counts no days for an exam that is over', () => {
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [{ ...two[1]!, examDate: manilaNoonInDays(-1) }], listingAccuracy: { upcat: 64 } })
      render(<HomeScreen />)
      expect(screen.getByRole('button', { name: 'UPCAT 2027, practice accuracy 64%' })).toBeTruthy()
    })
  })

  describe('streak tile', () => {
    it('shows the streak beside the exams, once', () => {
      mockUseHomeStats.mockReturnValue({ ...emptyStats, streakDays: 4 })
      render(<HomeScreen />)
      const tile = within(screen.getByTestId('today-tiles')).getByLabelText('4-day streak')
      expect(within(tile).getByText('4')).toBeTruthy()
      expect(screen.getAllByText(/streak/i)).toHaveLength(1)
    })

    it('is not there before there is one', () => {
      render(<HomeScreen />)
      expect(screen.queryByTestId('streak-tile')).toBeNull()
    })
  })

  describe('your exams', () => {
    it('the picker leads to every exam in Explore', () => {
      const { router } = require('expo-router')
      render(<HomeScreen />)
      fireEvent.press(screen.getByRole('button', { name: 'Add an exam' }))
      fireEvent.press(screen.getByRole('button', { name: 'See all exams' }))
      expect(router.push).toHaveBeenCalledWith('/(tabs)/explore')
    })

    it('with nothing in focus, one "Add an exam" opens the picker, exams with a mock first', () => {
      const { router } = require('expo-router')
      mockUseHomeCatalog.mockReturnValue({
        ...emptyCatalog,
        blueprintSlugs: ['upcat'],
        examListings: [{ slug: 'acet', title: 'ACET', examDate: null }, { slug: 'upcat', title: 'UPCAT', examDate: null }],
      })
      render(<HomeScreen />)
      expect(screen.getAllByRole('button', { name: 'Add an exam' })).toHaveLength(1)
      fireEvent.press(screen.getByRole('button', { name: 'Add an exam' }))
      const options = screen.getAllByRole('button', { name: /^Add .* to Focus/ })
      expect(options.map(o => o.props.accessibilityLabel)).toEqual(['Add UPCAT to Focus', 'Add ACET to Focus'])
      fireEvent.press(options[0]!)
      expect(mockAddListing).toHaveBeenCalledWith('upcat')
      expect(router.push).not.toHaveBeenCalled()
    })

    it('"Add an exam" stays once there are exams', () => {
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [focusUpcat] })
      render(<HomeScreen />)
      expect(screen.getAllByRole('button', { name: 'Add an exam' })).toHaveLength(1)
    })

    const focusUpcat = { slug: 'upcat', priority: 1, title: 'UPCAT 2026', type: 'exam', examDate: null, deadline: null }

    it('a focused exam with no score yet opens the diagnostic', () => {
      const { router } = require('expo-router')
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [focusUpcat] })
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, blueprintSlugs: ['upcat'] })
      render(<HomeScreen />)
      fireEvent.press(screen.getByRole('button', { name: 'UPCAT 2026, no score yet' }))
      expect(router.push).toHaveBeenCalledWith('/practice/diagnostic')
    })

    it('a focused exam with a mock best shows it and opens practice/start/:slug', () => {
      const { router } = require('expo-router')
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [focusUpcat] })
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, blueprintSlugs: ['upcat'], listingMockBest: new Map([['upcat', 72]]) })
      render(<HomeScreen />)
      expect(screen.getByText('72%')).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: 'UPCAT 2026, best score 72%' }))
      expect(router.push).toHaveBeenCalledWith('/practice/start/upcat')
    })

    it('a scoreless ACET (own published blueprint) goes to its own diagnostic', async () => {
      const { router } = require('expo-router')
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [{ ...focusUpcat, slug: 'acet', title: 'ACET 2026' }] })
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, blueprintSlugs: ['upcat', 'acet', 'ustet'] })
      render(<HomeScreen />)
      await act(async () => {})
      fireEvent.press(screen.getByRole('button', { name: 'ACET 2026, no score yet' }))
      expect(router.push).toHaveBeenCalledWith('/practice/diagnostic?exam=acet')
    })

    it('a scoreless exam with nothing to practise says so and opens its listing (never a dead-end diagnostic)', async () => {
      const { router } = require('expo-router')
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [{ ...focusUpcat, slug: 'random-exam', title: 'Random Exam' }] })
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, blueprintSlugs: ['upcat', 'acet', 'ustet'] })
      render(<HomeScreen />)
      await act(async () => {})
      expect(screen.getByText('No score yet')).toBeTruthy()
      expect(screen.getByText('Practice coming soon')).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: 'Random Exam, no score yet, practice coming soon' }))
      expect(router.push).toHaveBeenCalledWith('/listings/random-exam')
    })

    it('a scoreless exam with review topics but no mock opens its review chooser', async () => {
      const { router } = require('expo-router')
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [{ ...focusUpcat, slug: 'random-exam', title: 'Random Exam' }] })
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, blueprintSlugs: ['upcat'] })
      mockReviewContentSlugs.mockResolvedValue(new Set(['random-exam']))
      render(<HomeScreen />)
      await act(async () => {})
      fireEvent.press(screen.getByRole('button', { name: 'Random Exam, no score yet, mock exam coming soon' }))
      expect(router.push).toHaveBeenCalledWith('/practice/start/random-exam')
    })

    it('asks the DB, not loaded flashcard tags, whether an exam has review content', async () => {
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [{ ...focusUpcat, slug: 'random-exam', title: 'Random Exam' }] })
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, blueprintSlugs: ['upcat'], examListings: [{ slug: 'ustet', title: 'USTET', examDate: null }] })
      mockUsePracticeData.mockReturnValue({ ...emptyPracticeData, topicIdsByListingSlug: { 'random-exam': ['t1'] } })
      render(<HomeScreen />)
      await act(async () => {})
      expect(screen.getByRole('button', { name: 'Random Exam, no score yet, practice coming soon' })).toBeTruthy()
      expect([...mockReviewContentSlugs.mock.calls[0][1]].sort()).toEqual(['random-exam', 'ustet'])
    })

    it('labels nothing as coming soon until review content has loaded', () => {
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [{ ...focusUpcat, slug: 'random-exam', title: 'Random Exam' }] })
      mockReviewContentSlugs.mockReturnValue(new Promise(() => {}))
      render(<HomeScreen />)
      expect(screen.getByRole('button', { name: 'Random Exam, no score yet' })).toBeTruthy()
      expect(screen.queryByText(/coming soon/)).toBeNull()
    })

    it('labels nothing as coming soon until the catalog has loaded', () => {
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [{ ...focusUpcat, slug: 'random-exam', title: 'Random Exam' }] })
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, loaded: false })
      render(<HomeScreen />)
      expect(screen.getByRole('button', { name: 'Random Exam, no score yet' })).toBeTruthy()
      expect(screen.queryByText(/coming soon/)).toBeNull()
    })

    it('ignores a tap that depends on availability until it is known (never a wrong route)', () => {
      const { router } = require('expo-router')
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [{ ...focusUpcat, slug: 'acet', title: 'ACET 2026' }] })
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, loaded: false })
      render(<HomeScreen />)
      const row = screen.getByRole('button', { name: 'ACET 2026, no score yet' })
      expect(aria(row, 'aria-disabled')).toBe(true)
      fireEvent.press(row)
      expect(router.push).not.toHaveBeenCalledWith('/listings/acet')
      expect(router.push).not.toHaveBeenCalled()
    })

    it('says the tile is checking availability while its route waits on it', () => {
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [{ ...focusUpcat, slug: 'acet', title: 'ACET 2026' }] })
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, loaded: false })
      render(<HomeScreen />)
      expect(screen.getByRole('button', { name: 'ACET 2026, no score yet' }).props.accessibilityHint).toBe('Checking availability')
    })

    it('has no checking hint once the route is known', async () => {
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [{ ...focusUpcat, slug: 'acet', title: 'ACET 2026' }] })
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, blueprintSlugs: ['upcat', 'acet'] })
      render(<HomeScreen />)
      await act(async () => {})
      expect(screen.getByRole('button', { name: 'ACET 2026, no score yet' }).props.accessibilityHint).toBeUndefined()
    })

    it('forgets the old review availability when the exams change, until the new set loads', async () => {
      const { router } = require('expo-router')
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [{ ...focusUpcat, slug: 'random-exam', title: 'Random Exam' }] })
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, blueprintSlugs: ['upcat'] })
      render(<HomeScreen />)
      await waitFor(() => expect(screen.getByText('Practice coming soon')).toBeTruthy(), { timeout: 10_000 })
      // A new exam joins focus; its review content is still loading.
      mockReviewContentSlugs.mockReturnValue(new Promise(() => {}))
      mockUseHomeStats.mockReturnValue({
        ...emptyStats,
        focusedListings: [
          { ...focusUpcat, slug: 'random-exam', title: 'Random Exam' },
          { ...focusUpcat, slug: 'other-exam', title: 'Other Exam', priority: 2 },
        ],
      })
      screen.rerender(<HomeScreen />)
      await act(async () => {})
      expect(screen.queryByText(/coming soon/)).toBeNull()
      const row = screen.getByRole('button', { name: 'Other Exam, no score yet' })
      expect(aria(row, 'aria-disabled')).toBe(true)
      fireEvent.press(row)
      expect(router.push).not.toHaveBeenCalled()
    })

    it('a UPCAT row needs no availability: it opens the diagnostic even while loading', () => {
      const { router } = require('expo-router')
      mockUseHomeStats.mockReturnValue({ ...emptyStats, focusedListings: [focusUpcat] })
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, loaded: false })
      render(<HomeScreen />)
      fireEvent.press(screen.getByRole('button', { name: 'UPCAT 2026, no score yet' }))
      expect(router.push).toHaveBeenCalledWith('/practice/diagnostic')
    })

    it('excludes school-level focus entries', () => {
      mockUseHomeStats.mockReturnValue({
        ...emptyStats,
        focusedListings: [{ slug: 'school:abc123', priority: 1, title: 'Some School', type: 'school', examDate: null, deadline: null }],
      })
      render(<HomeScreen />)
      expect(screen.queryByRole('button', { name: /Some School/ })).toBeNull()
    })

    it('"Add an exam" opens the picker Sheet; choosing adds and closes it', async () => {
      mockUseHomeCatalog.mockReturnValue({ ...emptyCatalog, examListings: [{ slug: 'ustet', title: 'USTET', examDate: null }] })
      render(<HomeScreen />)
      await act(async () => {})
      fireEvent.press(screen.getByRole('button', { name: 'Add an exam' }))
      expect(screen.getByRole('header', { name: 'Add an exam' })).toBeTruthy()
      expect(screen.getByText('Practice coming soon')).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: 'Add USTET to Focus, practice coming soon' }))
      expect(mockAddListing).toHaveBeenCalledWith('ustet')
      // The sheet animates out before it unmounts (iOS redesign P3).
      await waitForSheetExit()
      expect(screen.queryByRole('button', { name: /Add USTET to Focus/ })).toBeNull()
    })

    it('shows a skeleton while exams load', () => {
      mockUseHomeStats.mockReturnValue({ ...emptyStats, loading: true })
      render(<HomeScreen />)
      expect(screen.getByLabelText('Loading your exams')).toBeTruthy()
    })

    it('shows an error with a retry when exams fail to load', () => {
      const refresh = jest.fn().mockResolvedValue(undefined)
      mockUseHomeStats.mockReturnValue({ ...emptyStats, error: true, refresh })
      render(<HomeScreen />)
      expect(screen.getByText("Couldn't load your exams")).toBeTruthy()
      fireEvent.press(screen.getAllByRole('button', { name: 'Try again' })[0]!)
      expect(refresh).toHaveBeenCalled()
    })

    it('shows an empty state when there is nothing to suggest', () => {
      render(<HomeScreen />)
      expect(screen.getByText('No exams yet')).toBeTruthy()
    })
  })

  // ── Coming up (was News & Dates) ──────────────────────────────────────────
  describe('coming up', () => {
    it('has a header and a "See all" link to Explore news', () => {
      const { router } = require('expo-router')
      render(<HomeScreen />)
      expect(screen.getByRole('header', { name: 'Coming up' })).toBeTruthy()
      expect(screen.getByText('See all')).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: 'See all dates and news' }))
      expect(router.push).toHaveBeenCalledWith('/(tabs)/explore?section=news')
    })

    it('shows an empty state when nothing is coming up', async () => {
      render(<HomeScreen />)
      expect(await screen.findByText('Nothing coming up yet')).toBeTruthy()
    })

    it('shows a focused deadline with its day count', async () => {
      mockUseHomeStats.mockReturnValue({
        ...emptyStats,
        focusedListings: [{ slug: 'dost', priority: 1, title: 'DOST-SEI', type: 'scholarship', examDate: null, deadline: manilaNoonInDays(10) }],
      })
      render(<HomeScreen />)
      // Within two weeks: warningStrong (calm, not danger).
      expect(flatStyle(await screen.findByText('In 10 days')).color).toBe(lightTheme.warningStrong)
      // An iOS Calendar-style date tile leads the row.
      expect(within(screen.getByTestId('coming-up')).getByTestId('date-tile', { includeHiddenElements: true })).toBeTruthy()
    })

    it('a date further out reads in textSecondary', async () => {
      mockUseHomeStats.mockReturnValue({
        ...emptyStats,
        focusedListings: [{ slug: 'dost', priority: 1, title: 'DOST-SEI', type: 'scholarship', examDate: null, deadline: manilaNoonInDays(30) }],
      })
      render(<HomeScreen />)
      expect(flatStyle(await screen.findByText('In 30 days')).color).toBe(lightTheme.textSecondary)
    })

    it('names the official source host only when the data has one', async () => {
      mockUseHomeStats.mockReturnValue({
        ...emptyStats,
        focusedListings: [
          { slug: 'dost', priority: 1, title: 'DOST-SEI', type: 'scholarship', examDate: null, deadline: manilaNoonInDays(8), sourceUrl: 'https://www.sei.dost.gov.ph/apply' },
          { slug: 'other', priority: 2, title: 'Other Grant', type: 'scholarship', examDate: null, deadline: manilaNoonInDays(9), sourceUrl: null },
        ],
      })
      render(<HomeScreen />)
      expect(await screen.findByText('Deadline · Source: sei.dost.gov.ph')).toBeTruthy()
      expect(screen.getByRole('button', { name: /^DOST-SEI, Deadline on .*, in 8 days, source sei\.dost\.gov\.ph$/ })).toBeTruthy()
      // No source in the data: no source line, never a made-up one.
      const other = screen.getByRole('button', { name: /^Other Grant, Deadline on .*, in 9 days$/ })
      expect(within(other).queryByText(/Source:/)).toBeNull()
      expect(within(other).getByText('Deadline')).toBeTruthy()
    })

    it('folds an admissions event into the list', async () => {
      const isoDate = new Date(Date.now() + 30 * DAY).toISOString().slice(0, 10)
      mockAdmissionsRows.value = [{
        id: 'au-dost-deadline', reportDate: '2026-06-01', severity: 'important', schoolSlug: null, schoolName: 'DOST',
        title: 'DOST SEI Application Deadline', body: 'Last day to apply.', actionRequired: null,
        eventDate: isoDate, eventType: 'deadline', sources: '[]', verified: false, remoteUpdatedAt: null,
      }]
      render(<HomeScreen />)
      expect(await screen.findByText('DOST SEI Application Deadline')).toBeTruthy()
    })

    const update = (o: object) => ({
      id: 'u', reportDate: '2026-06-01', severity: 'urgent', schoolSlug: null, schoolName: 'UP', title: 'Update', body: 'A long article body.',
      actionRequired: null, eventDate: null, eventType: null, sources: '[]', verified: false, remoteUpdatedAt: null, ...o,
    })
    const isoInDays = (days: number) => new Date(manilaNoonInDays(days)).toISOString().slice(0, 10)

    // Rows deleted on the server stay on the phone: Today must drop them itself.
    it('never shows an update whose date has passed', async () => {
      mockAdmissionsRows.value = [update({ id: 'a', title: 'Yesterday', eventDate: isoInDays(-1) }), update({ id: 'b', title: 'This day', eventDate: isoInDays(0) })]
      render(<HomeScreen />)
      expect(await screen.findByText('This day')).toBeTruthy()
      expect(screen.queryByText('Yesterday')).toBeNull()
    })

    it('drops an event when the day turns over while the app was away', async () => {
      const { AppState } = require('react-native')
      const wake: ((s: string) => void)[] = []
      // Swapped by hand: restoring a spy would also strip the preset's own mock.
      const listen = AppState.addEventListener
      AppState.addEventListener = (_: string, cb: (s: string) => void) => { wake.push(cb); return { remove: jest.fn() } }
      mockAdmissionsRows.value = [update({ title: 'This day', eventDate: isoInDays(0) })]
      render(<HomeScreen />)
      expect(await screen.findByText('This day')).toBeTruthy()
      const tomorrow = Date.now() + DAY
      const clock = jest.spyOn(Date, 'now').mockReturnValue(tomorrow)
      await act(async () => { wake.forEach(cb => cb('active')) })
      expect(screen.queryByText('This day')).toBeNull()
      clock.mockRestore()
      AppState.addEventListener = listen
    })

    it('shows one undated update at most, by its title alone', async () => {
      mockAdmissionsRows.value = [update({ id: 'a', title: 'First' }), update({ id: 'b', title: 'Second', severity: 'info' })]
      render(<HomeScreen />)
      expect(await screen.findByRole('button', { name: 'First' })).toBeTruthy()
      expect(screen.queryByText('Second')).toBeNull()
      expect(screen.queryByText(/article body/)).toBeNull()
    })

    it('does not repeat an exam that has a countdown tile', async () => {
      mockUseHomeStats.mockReturnValue({
        ...emptyStats,
        focusedListings: [{ slug: 'upcat', priority: 1, title: 'UPCAT 2027', type: 'exam', examDate: manilaNoonInDays(20), deadline: null }],
      })
      render(<HomeScreen />)
      expect(await screen.findByText('Nothing coming up yet')).toBeTruthy()
      expect(within(screen.getByTestId('coming-up')).queryByText('UPCAT 2027')).toBeNull()
    })

    it('shows at most three entries', async () => {
      mockUseHomeStats.mockReturnValue({
        ...emptyStats,
        focusedListings: [1, 2, 3, 4, 5].map(i => ({
          slug: `s${i}`, priority: i, title: `Scholarship ${i}`, type: 'scholarship', examDate: null, deadline: Date.now() + i * 5 * DAY,
        })),
      })
      render(<HomeScreen />)
      expect(await screen.findByText('Scholarship 3')).toBeTruthy()
      expect(screen.queryByText('Scholarship 4')).toBeNull()
    })

    it('says so, with a retry, when admissions news fails to load', async () => {
      mockAdmissionsRows.fail = true
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
      render(<HomeScreen />)
      expect(await screen.findByText("Couldn't load admissions news")).toBeTruthy()
      mockAdmissionsRows.fail = false
      fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
      await waitFor(() => expect(screen.queryByText("Couldn't load admissions news")).toBeNull())
      warn.mockRestore()
    })
  })

  // ── Structure ─────────────────────────────────────────────────────────────
  describe('structure', () => {
    it('keeps the owner order: next step, tiles, plan, then Coming up', () => {
      // Real data everywhere, so no EmptyState titles (also headers) render.
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, items: [planItem()] })
      mockUseHomeStats.mockReturnValue({
        ...emptyStats,
        focusedListings: [{ slug: 'upcat', priority: 1, title: 'UPCAT 2027', type: 'exam', examDate: manilaNoonInDays(20), deadline: null }],
      })
      render(<HomeScreen />)
      const texts = allText()
      const idx = (label: string) => texts.indexOf(label)
      expect(idx('Next')).toBeGreaterThanOrEqual(0)
      // The countdown tile's day count comes next ("20").
      expect(idx('20')).toBeGreaterThan(idx('Next'))
      expect(idx("Today's plan")).toBeGreaterThan(idx('20'))
      expect(idx('Coming up')).toBeGreaterThan(idx("Today's plan"))
      // Greeting, next step, plan, Coming up and its empty state, nothing more.
      expect(screen.getAllByRole('header').length).toBeLessThanOrEqual(5)
    })

    it('no longer repeats blocks other tabs own', () => {
      render(<HomeScreen />)
      for (const gone of ['Subject preparedness', 'Recommended Scholarships', 'Estimated Admission Score', 'Explore', 'My Entrance Exams', 'News & Dates']) {
        expect(screen.queryByText(gone)).toBeNull()
      }
    })

    it('never renders "behind", "only … left" or the old Taglish sign-off', async () => {
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, tomorrowItemCount: 1, items: [planItem({ completedAt: 3 })] })
      mockUseHomeStats.mockReturnValue({
        ...emptyStats,
        practiceDayIndices: [todayIndex() - 3],
        focusedListings: [{ slug: 'upcat', priority: 1, title: 'UPCAT 2027', type: 'exam', examDate: manilaNoonInDays(5), deadline: null }],
      })
      render(<HomeScreen />)
      await act(async () => {})
      const text = allText().join(' ')
      expect(text).not.toMatch(/\bbehind\b/i)
      expect(text).not.toMatch(/only \d+ .*left/i)
      expect(text).not.toMatch(/Tapos na/)
      expect(text).toMatch(/Done for today/)
    })

    it('renders no emoji anywhere', async () => {
      mockUseStudyPlan.mockReturnValue({ ...emptyStudyPlan, items: [planItem(), planItem({ id: 2, kind: 'srs_review' })] })
      mockUseHomeStats.mockReturnValue({ ...emptyStats, streakDays: 4 })
      render(<HomeScreen />)
      await screen.findByText('Nothing coming up yet')
      expect(allText().join(' ')).not.toMatch(/\p{Extended_Pictographic}/u)
    })

    it('puts the day and Coming up side by side on desktop', () => {
      mockBp.value = 'expanded'
      render(<HomeScreen />)
      const row = screen.getByTestId('two-column')
      expect(row.props.style).toMatchObject({ flexDirection: 'row' })
      expect(within(row).getByTestId('next-step')).toBeTruthy()
      expect(within(row).getByTestId('today-tiles')).toBeTruthy()
      expect(within(row).getByTestId('coming-up')).toBeTruthy()
    })

    it('stacks everything in one column on a phone', () => {
      render(<HomeScreen />)
      expect(screen.getByTestId('two-column').props.style).toMatchObject({ flexDirection: 'column' })
    })
  })
})
