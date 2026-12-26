import React from 'react'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react-native'
import { NewsFeed as UpdatesScreen } from '../../../components/explore/NewsFeed'

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}))

jest.mock('@lineiconshq/react-native-lineicons', () => ({ Lineicons: () => null }))

const mockBp: { value: 'compact' | 'medium' | 'expanded' } = { value: 'compact' }
jest.mock('../../../hooks/useBreakpoint', () => {
  const actual = jest.requireActual('../../../hooks/useBreakpoint')
  return { ...actual, useBreakpoint: () => mockBp.value }
})

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))

// Mock NewsDetailModal to avoid native Modal nesting issues in tests.
// Use a lazy require inside the factory so the variable name rule is satisfied.
jest.mock('../../../components/updates/NewsDetailModal', () => ({
  NewsDetailModal: ({ item, onClose }: any) => {
    const { Text, TouchableOpacity } = require('react-native')
    return (
      <>
        <Text testID="modal-title">{item.title}</Text>
        <Text testID="modal-body">{item.body}</Text>
        {item.actionRequired ? <Text testID="modal-action">{item.actionRequired}</Text> : null}
        <TouchableOpacity testID="modal-close" onPress={onClose} />
      </>
    )
  },
}))

jest.mock('../../../hooks/useDb', () => ({
  useDb: jest.fn(),
}))

jest.mock('../../../hooks/useHomeStats', () => ({
  useHomeStats: () => ({
    importantDayIndices: [],
    practiceDayIndices: [],
    noteReminders: [],
    refresh: jest.fn().mockResolvedValue(undefined),
  }),
}))

jest.mock('../../../services/notifications', () => ({
  requestNotificationPermissions: jest.fn().mockResolvedValue(true),
  cancelCountdownNotifications: jest.fn().mockResolvedValue(undefined),
  scheduleNoteReminder: jest.fn().mockResolvedValue(undefined),
  cancelNoteReminder: jest.fn().mockResolvedValue(undefined),
}))

// The question bank this device holds (hooks/useFirstDownload.ts). Default: synced, nothing more to fetch.
const mockBank = jest.fn(async () => ({ size: 0, syncedAt: 1 }))
jest.mock('../../../services/questionBank', () => ({ readQuestionBank: () => mockBank() }))

const mockSheet = jest.fn()
const mockInvalidate = jest.fn()
jest.mock('../../../services/queryCache', () => ({
  ...jest.requireActual('../../../services/queryCache'),
  invalidate: (...a: unknown[]) => mockInvalidate(...a),
}))
jest.mock('../../../components/calendar/DateActionSheet', () => ({
  DateActionSheet: (props: any) => { mockSheet(props); return null },
}))

jest.mock('../../../components/calendar/MonthSheet', () => ({
  MonthSheet: () => null,
}))

// ── DB factory ────────────────────────────────────────────────────────────────

const TODAY = new Date().toISOString().slice(0, 10)
// The Manila calendar date five days ahead (toISOString alone gives the UTC date,
// a day behind Manila between midnight and 8 am).
const FUTURE = new Date(Date.now() + 8 * 3_600_000 + 5 * 86_400_000).toISOString().slice(0, 10)

const makeDb = (rows: any[] = []) => ({
  select: jest.fn(() => ({
    from: jest.fn().mockResolvedValue(rows),
  })),
})

const URGENT_ROW = {
  id: 'u1',
  reportDate: TODAY,
  severity: 'urgent',
  schoolSlug: 'up-diliman',
  schoolName: 'UP Diliman',
  title: 'UPCAT Application Now Open',
  body: 'Apply before the deadline.',
  actionRequired: 'Submit your application form now.',
  eventDate: null,
  eventType: null,
  sources: '[]',
  verified: true,
  remoteUpdatedAt: null,
}

const INFO_ROW = {
  id: 'i1',
  reportDate: TODAY,
  severity: 'info',
  schoolSlug: 'ust',
  schoolName: 'UST',
  title: 'USTET Results Released',
  body: 'Check the official UST website.',
  actionRequired: null,
  eventDate: null,
  eventType: null,
  sources: JSON.stringify([{ label: 'UST Portal', url: 'https://ust.edu.ph' }]),
  verified: false,
  remoteUpdatedAt: null,
}

const EVENT_ROW = {
  id: 'e1',
  reportDate: TODAY,
  severity: 'important',
  schoolSlug: 'admu',
  schoolName: 'Ateneo',
  title: 'ACET Exam Day',
  body: 'Bring your permit.',
  actionRequired: null,
  eventDate: FUTURE,
  eventType: 'Exam',
  sources: '[]',
  verified: true,
  remoteUpdatedAt: null,
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('UpdatesScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockBp.value = 'compact'
  })

  // Redesign M1: the Updates tab is now Explore's "News & dates" section, so
  // the feed renders without its own screen title (Explore owns the header).
  it('renders as a section without the old Updates screen title', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb())
    render(<UpdatesScreen />)
    expect(screen.queryByText('Updates')).toBeNull()
    expect(screen.getByTestId('updates-calendar-strip')).toBeTruthy()
  })

  // iOS redesign P2b: native tabs track the first scroll view in the tree;
  // the feed's root scroll view is it (the calendar strip scrolls inside it).
  it('its root scroll view is the first descendant (iOS native tabs minimize on it)', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb())
    const { firstScrollDescendant } = require('../../../test-utils/firstScrollDescendant')
    const r = render(<UpdatesScreen />)
    expect(firstScrollDescendant(r.UNSAFE_root)?.props.testID).toBe('news-scroll')
  })

  it("reloads the feed when Explore's header refresh bumps refreshKey", async () => {
    const { useDb } = require('../../../hooks/useDb')
    const db = makeDb()
    useDb.mockReturnValue(db)
    const { rerender } = render(<UpdatesScreen refreshKey={0} />)
    await waitFor(() => expect(db.select).toHaveBeenCalledTimes(1))
    rerender(<UpdatesScreen refreshKey={1} />)
    await waitFor(() => expect(db.select).toHaveBeenCalledTimes(2))
  })

  it('keeps the refreshed feed when the older load resolves after it', async () => {
    const { useDb } = require('../../../hooks/useDb')
    const loads: ((rows: any[]) => void)[] = []
    useDb.mockReturnValue({
      select: jest.fn(() => ({
        from: jest.fn(() => new Promise<any[]>(resolve => { loads.push(resolve) })),
      })),
    })
    const { rerender } = render(<UpdatesScreen refreshKey={0} />)
    rerender(<UpdatesScreen refreshKey={1} />)
    await waitFor(() => expect(loads).toHaveLength(2))
    await act(async () => { loads[1]!([URGENT_ROW]) })
    await act(async () => { loads[0]!([INFO_ROW]) })
    expect(screen.getByText('UPCAT Application Now Open')).toBeTruthy()
    expect(screen.queryByText('USTET Results Released')).toBeNull()
  })

  it('ignores a load that resolves after the feed unmounts', async () => {
    const { useDb } = require('../../../hooks/useDb')
    const loads: ((rows: any[]) => void)[] = []
    useDb.mockReturnValue({
      select: jest.fn(() => ({
        from: jest.fn(() => new Promise<any[]>(resolve => { loads.push(resolve) })),
      })),
    })
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {})
    const view = render(<UpdatesScreen />)
    await waitFor(() => expect(loads).toHaveLength(1))
    view.unmount()
    await act(async () => { loads[0]!([URGENT_ROW]) })
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
  })

  it('renders the Results Tracker card', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb())
    render(<UpdatesScreen />)
    expect(screen.getByText('Results Tracker')).toBeTruthy()
  })

  it('pushes /results-tracker when Results Tracker is pressed', async () => {
    const { router } = require('expo-router')
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb())
    render(<UpdatesScreen />)
    fireEvent.press(screen.getByRole('button', { name: /^Results Tracker/ }))
    expect(router.push).toHaveBeenCalledWith('/results-tracker')
  })

  it('renders Upcoming dates when event rows exist, with how soon each is', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb([EVENT_ROW]))
    render(<UpdatesScreen />)
    await waitFor(() => {
      // Title appears in both Upcoming dates and Admissions news
      expect(screen.getAllByText('ACET Exam Day').length).toBeGreaterThanOrEqual(1)
      // The tile shows the day; the row's name says the exact date (the trust rule).
      expect(screen.getByText('Ateneo · Exam')).toBeTruthy()
      expect(screen.getByRole('button', { name: /^ACET Exam Day, [A-Z][a-z]{2} \d{1,2}, \d{4}, In 5 days, Ateneo · Exam$/ })).toBeTruthy()
      expect(screen.getByText('In 5 days')).toBeTruthy()
      expect(screen.getByRole('header', { name: 'Upcoming dates' })).toBeTruthy()
    })
    // No source in the row: the feed item has none, so none is named.
    expect(screen.queryByText(/Source:/)).toBeNull()
  })

  it('an upcoming date names its source host when the feed item has one', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb([{ ...EVENT_ROW, sources: '[{"label":"ateneo.edu","url":"https://www.ateneo.edu/acet"}]' }]))
    render(<UpdatesScreen />)
    expect(await screen.findByText('Ateneo · Exam · Source: ateneo.edu')).toBeTruthy()
  })

  it('an upcoming date opens its announcement', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb([EVENT_ROW]))
    render(<UpdatesScreen />)
    fireEvent.press((await screen.findAllByRole('button', { name: /^ACET Exam Day, / }))[0]!)
    expect(screen.getByTestId('modal-body').props.children).toBe('Bring your permit.')
  })

  it('news about a day that has passed is never upcoming nor current: only the full list has it, marked Passed', async () => {
    const { useDb } = require('../../../hooks/useDb')
    const past = { ...URGENT_ROW, id: 'p1', title: 'Old Exam Day', eventDate: '2020-03-01', eventType: 'Exam' }
    useDb.mockReturnValue(makeDb([past, INFO_ROW]))
    render(<UpdatesScreen />)
    await screen.findByText('USTET Results Released')
    expect(screen.queryByText('Old Exam Day')).toBeNull()
    expect(screen.queryByText('Upcoming dates')).toBeNull()
    fireEvent.press(screen.getByRole('button', { name: 'Show more news (1)' }))
    expect(screen.getByRole('button', { name: /^Old Exam Day, .+, Passed$/ })).toBeTruthy()
    expect(screen.queryByText('Urgent')).toBeNull()
    expect(screen.queryByRole('button', { name: /^Show more news/ })).toBeNull()
  })

  it('an old announcement with no date is not current either, and carries no urgency', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb([{ ...URGENT_ROW, reportDate: '2020-03-01' }]))
    render(<UpdatesScreen />)
    expect(await screen.findByText('Nothing new right now.')).toBeTruthy()
    expect(screen.queryByText('UPCAT Application Now Open')).toBeNull()
    fireEvent.press(screen.getByRole('button', { name: 'Show more news (1)' }))
    expect(screen.getByText(/Posted Mar 1, 2020$/)).toBeTruthy()
    expect(screen.queryByText('Urgent')).toBeNull()
  })

  it('a long feed opens a page at a time and ends with every item shown', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb(Array.from({ length: 30 }, (_, i) => ({ ...INFO_ROW, id: `n${i}`, title: `Notice ${i}` }))))
    render(<UpdatesScreen />)
    expect(await screen.findAllByText(/^Notice /)).toHaveLength(5)
    fireEvent.press(screen.getByRole('button', { name: 'Show more news (25)' }))
    expect(screen.getAllByText(/^Notice /)).toHaveLength(25)
    fireEvent.press(screen.getByRole('button', { name: 'Show more news (5)' }))
    expect(screen.getAllByText(/^Notice /)).toHaveLength(30)
  })

  it('hides Upcoming Events section when no future events', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb([URGENT_ROW]))
    render(<UpdatesScreen />)
    await waitFor(() => {
      expect(screen.getByText('UPCAT Application Now Open')).toBeTruthy()
      expect(screen.queryByText('Upcoming dates')).toBeNull()
    })
  })

  it('renders News section with urgent badge for urgent row', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb([URGENT_ROW]))
    render(<UpdatesScreen />)
    await waitFor(() => {
      expect(screen.getByText('UPCAT Application Now Open')).toBeTruthy()
      expect(screen.getByText('Urgent')).toBeTruthy()
    })
  })

  it('renders urgent item before info item (severity ordering)', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb([INFO_ROW, URGENT_ROW]))
    render(<UpdatesScreen />)
    await waitFor(() => {
      const urgentEl = screen.getByText('UPCAT Application Now Open')
      const infoEl = screen.getByText('USTET Results Released')
      // Both must be present; urgentEl should appear before infoEl in the tree
      expect(urgentEl).toBeTruthy()
      expect(infoEl).toBeTruthy()
    })
    const order = JSON.stringify(screen.toJSON())
    expect(order.indexOf('UPCAT Application Now Open')).toBeLessThan(order.indexOf('USTET Results Released'))
  })

  // ── Redesign M2: states and structure ────────────────────────────────────

  it('a news row is one button named with its severity, and opens the detail', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb([URGENT_ROW]))
    render(<UpdatesScreen />)
    fireEvent.press(await screen.findByRole('button', { name: /^Urgent: UPCAT Application Now Open/ }))
    expect(screen.getByTestId('modal-title')).toBeTruthy()
  })

  it('shows a skeleton until the feed has loaded', () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue({ select: jest.fn(() => ({ from: jest.fn(() => new Promise(() => {})) })) })
    render(<UpdatesScreen />)
    expect(screen.getByTestId('news-skeleton')).toBeTruthy()
  })

  it('says plainly when there is no news yet', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb([]))
    render(<UpdatesScreen />)
    expect(await screen.findByText('No admissions news yet')).toBeTruthy()
  })

  it('a failed load shows a retry instead of an empty feed', async () => {
    const { useDb } = require('../../../hooks/useDb')
    let calls = 0
    useDb.mockReturnValue({
      select: jest.fn(() => ({
        from: jest.fn(() => (calls++ === 0 ? Promise.reject(new Error('offline')) : Promise.resolve([URGENT_ROW]))),
      })),
    })
    render(<UpdatesScreen />)
    fireEvent.press(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('UPCAT Application Now Open')).toBeTruthy()
  })

  it('on desktop, news sits beside the calendar in two columns', async () => {
    mockBp.value = 'expanded'
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb([URGENT_ROW]))
    render(<UpdatesScreen />)
    await screen.findByText('UPCAT Application Now Open')
    expect(screen.getByTestId('news-columns').props.style).toEqual(expect.objectContaining({ flexDirection: 'row' }))
  })

  it('no longer renders the removed ISKOTIFY UPDATES section', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb())
    render(<UpdatesScreen />)
    expect(screen.queryByText('ISKOTIFY UPDATES')).toBeNull()
  })

  it('CalendarStrip wrapper renders on Updates screen', async () => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb())
    render(<UpdatesScreen />)
    // The calendar strip container is rendered (month label — current month)
    expect(screen.getByTestId('updates-calendar-strip')).toBeTruthy()
  })

  it('a saved reminder refreshes the calendar marks, and the sheet keeps its day while it closes', async () => {
    const { useDb } = require('../../../hooks/useDb')
    const values = jest.fn().mockReturnValue(Object.assign(Promise.resolve(), { onConflictDoUpdate: () => Promise.resolve() }))
    useDb.mockReturnValue({ ...makeDb([]), insert: () => ({ values }) })
    mockInvalidate.mockReset()
    render(<UpdatesScreen />)
    fireEvent.press(await screen.findByRole('button', { name: /, today/ }))
    const open = mockSheet.mock.calls.at(-1)[0]
    expect(open.visible).toBe(true)
    await act(async () => {
      await open.onSaveReminder({ title: 'Review', type: 'text', content: '', reminderAt: Date.now() + 60_000 })
    })
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ title: 'Review' }))
    expect(mockInvalidate).toHaveBeenCalledWith('home:')
    const closed = mockSheet.mock.calls.at(-1)[0]
    expect(closed.visible).toBe(false)
    expect(closed.dayStartMs).toBe(open.dayStartMs)
  })

  it('opened before the first download finished: says so, then shows the news when it arrives', async () => {
    const { useDb } = require('../../../hooks/useDb')
    const cache = jest.requireActual('../../../services/queryCache')
    let rows: any[] = []
    useDb.mockReturnValue({ select: () => ({ from: () => Promise.resolve(rows) }) })
    cache.invalidate('')
    mockBank.mockResolvedValue({ size: 0, syncedAt: 0 })
    try {
      render(<UpdatesScreen />)
      expect(await screen.findByText('Getting admissions news ready')).toBeTruthy()
      expect(screen.queryByText('No admissions news yet')).toBeNull()
      rows = [URGENT_ROW]
      mockBank.mockResolvedValue({ size: 9, syncedAt: 5 })
      await act(async () => { cache.invalidate('') })
      expect(await screen.findByText('UPCAT Application Now Open')).toBeTruthy()
    } finally { mockBank.mockResolvedValue({ size: 0, syncedAt: 1 }) }
  })
})
