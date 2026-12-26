import { buildNewsAndDatesFeed, entryDaysAway } from '../newsAndDatesFeed'
import type { FeedItem } from '../admissionsFeed'

const NOW = new Date('2026-07-24T00:00:00Z').getTime()
const DAY = 86_400_000

function admission(overrides: Partial<FeedItem> = {}): FeedItem {
  return {
    id: overrides.id ?? 'a1',
    reportDate: '2026-06-01',
    severity: 'info',
    title: 'Some admission item',
    body: 'Body text',
    eventDate: null,
    eventType: null,
    ...overrides,
  }
}

describe('buildNewsAndDatesFeed on the local day (Asia/Manila, +8h)', () => {
  const PH = 8 * 3_600_000
  const examDay = Date.UTC(2026, 9, 1) // date-only exam value, UTC midnight
  const manila = (d: number, h: number, m: number) => Date.UTC(2026, 9, d, h - 8, m)
  const listing = [{ slug: 'upcat', title: 'UPCAT', type: 'exam', examDate: examDay, deadline: null }]

  it.each([[0, 0], [7, 59], [8, 1], [23, 59]])('keeps the exam in the feed all through exam day (%i:%i local)', (h, m) => {
    const feed = buildNewsAndDatesFeed({ focusedListings: listing, noteReminders: [], admissionItems: [], now: manila(1, h, m), offsetMs: PH })
    expect(feed.map(e => e.slug)).toEqual(['upcat'])
  })

  it('drops it the next local day', () => {
    const feed = buildNewsAndDatesFeed({ focusedListings: listing, noteReminders: [], admissionItems: [], now: manila(2, 0, 1), offsetMs: PH })
    expect(feed).toEqual([])
  })

  it('treats an admissions event dated "today" local as upcoming at 01:00 and a yesterday one as past', () => {
    const items = [
      admission({ id: 'today', eventDate: '2026-10-02', title: 'T' }),
      admission({ id: 'yday', eventDate: '2026-10-01', title: 'Y' }),
    ]
    const feed = buildNewsAndDatesFeed({ focusedListings: [], noteReminders: [], admissionItems: items, now: manila(2, 1, 0), offsetMs: PH })
    expect(feed.filter(e => e.kind === 'admission').map(e => e.title)).toEqual(['T'])
  })
})

// Rows deleted on the server stay on installed apps, so this filter is what
// keeps old news off Today. Fixed clock, Philippine time.
describe('old news never shows (Philippine time, +8h)', () => {
  const PH = 8 * 3_600_000
  const today = (h: number, m: number) => Date.UTC(2026, 11, 26, h - 8, m)
  const build = (items: FeedItem[], now: number) =>
    buildNewsAndDatesFeed({ focusedListings: [], noteReminders: [], admissionItems: items, now, offsetMs: PH }).map(e => e.title)

  it.each([[0, 0], [7, 59], [8, 0], [23, 59]])('drops an update whose event was yesterday, whatever its severity (%i:%i)', (h, m) => {
    const items = ['urgent', 'important', 'info', 'no_change'].map(severity =>
      admission({ id: severity, severity, title: severity, eventDate: '2026-12-25' }))
    expect(build(items, today(h, m))).toEqual([])
  })

  it.each([[0, 0], [7, 59], [8, 0], [23, 59]])('keeps an event of today all day (%i:%i)', (h, m) => {
    expect(build([admission({ title: 'Today', eventDate: '2026-12-26' })], today(h, m))).toEqual(['Today'])
  })

  it('drops yesterday when the date arrives with a time on it', () => {
    expect(build([admission({ eventDate: '2026-12-25T00:00:00+00:00' })], today(12, 0))).toEqual([])
  })

  it('shows one undated update at most, by its title: its article text never leaves the feed', () => {
    const items = [
      admission({ id: 'info', title: 'Info' }),
      admission({ id: 'urgent', severity: 'urgent', title: 'Urgent', body: 'A long article body' }),
      admission({ id: 'old', severity: 'urgent', title: 'Old', eventDate: '2025-08-01' }),
    ]
    const feed = buildNewsAndDatesFeed({ focusedListings: [], noteReminders: [], admissionItems: items, now: today(9, 0), offsetMs: PH })
    expect(feed.map(e => e.title)).toEqual(['Urgent'])
    expect(JSON.stringify(feed)).not.toContain('article body')
  })
})

describe('exams that already have a countdown tile', () => {
  const upcat = { slug: 'upcat', title: 'UPCAT', type: 'exam', examDate: NOW + 20 * DAY, deadline: NOW + 5 * DAY }

  it('list their application deadline, not the exam date again', () => {
    const feed = buildNewsAndDatesFeed({ focusedListings: [upcat], noteReminders: [], admissionItems: [], now: NOW, examsOnTiles: true })
    expect(feed.map(e => [e.label, e.date])).toEqual([['Deadline', upcat.deadline]])
  })

  it('and an admissions event on that exam date does not bring it back', () => {
    const feed = buildNewsAndDatesFeed({
      focusedListings: [{ ...upcat, deadline: null }], noteReminders: [], now: NOW, examsOnTiles: true,
      admissionItems: [admission({ severity: 'urgent', eventDate: '2026-08-13', eventType: 'exam' })],
    })
    expect(feed).toEqual([])
  })

  it('an exam with only an application deadline calls it a deadline', () => {
    const feed = buildNewsAndDatesFeed({ focusedListings: [{ ...upcat, examDate: null }], noteReminders: [], admissionItems: [], now: NOW })
    expect(feed[0]!.label).toBe('Deadline')
  })
})

describe('buildNewsAndDatesFeed', () => {
  it('returns an empty feed when there is nothing to show', () => {
    const feed = buildNewsAndDatesFeed({ focusedListings: [], noteReminders: [], admissionItems: [], now: NOW })
    expect(feed).toEqual([])
  })

  it('includes a future focused-listing exam date', () => {
    const feed = buildNewsAndDatesFeed({
      focusedListings: [{ slug: 'upcat', title: 'UPCAT 2026', type: 'exam', examDate: NOW + 10 * DAY, deadline: null }],
      noteReminders: [],
      admissionItems: [],
      now: NOW,
    })
    expect(feed).toHaveLength(1)
    expect(feed[0]).toMatchObject({ kind: 'listing', title: 'UPCAT 2026', label: 'Exam', slug: 'upcat' })
  })

  it('excludes past focused-listing dates', () => {
    const feed = buildNewsAndDatesFeed({
      focusedListings: [{ slug: 'upcat', title: 'UPCAT 2025', type: 'exam', examDate: NOW - 10 * DAY, deadline: null }],
      noteReminders: [],
      admissionItems: [],
      now: NOW,
    })
    expect(feed).toHaveLength(0)
  })

  it('sorts dated entries (listing, reminder, admission) ascending by date', () => {
    const feed = buildNewsAndDatesFeed({
      focusedListings: [{ slug: 'later-exam', title: 'Later Exam', type: 'exam', examDate: NOW + 20 * DAY, deadline: null }],
      noteReminders: [{ noteId: 'n1', noteTitle: 'Soonest reminder', reminderAt: NOW + 2 * DAY }],
      admissionItems: [admission({ id: 'ev1', severity: 'urgent', title: 'Mid event', eventDate: '2026-08-03', eventType: 'deadline' })],
      now: NOW,
    })
    expect(feed.map(f => f.title)).toEqual(['Soonest reminder', 'Mid event', 'Later Exam'])
  })

  it('adds one news row, the most severe, after the dated entries', () => {
    const feed = buildNewsAndDatesFeed({
      focusedListings: [{ slug: 'upcat', title: 'UPCAT', type: 'exam', examDate: NOW + DAY, deadline: null }],
      noteReminders: [],
      admissionItems: [
        admission({ id: 'urgent-news', severity: 'urgent', title: 'Urgent news', reportDate: '2026-07-20' }),
        admission({ id: 'info-news', severity: 'info', title: 'Info news', reportDate: '2026-07-01' }),
      ],
      now: NOW,
      limit: 5,
    })
    expect(feed.map(f => f.title)).toEqual(['UPCAT', 'Urgent news'])
    expect(feed[1]!.kind).toBe('news')
  })

  it('does not surface an admission event twice (as a dated entry AND as news)', () => {
    const feed = buildNewsAndDatesFeed({
      focusedListings: [],
      noteReminders: [],
      admissionItems: [admission({ id: 'dup', severity: 'urgent', title: 'Dup event', eventDate: '2026-08-03', eventType: 'exam' })],
      now: NOW,
    })
    expect(feed).toHaveLength(1)
    expect(feed[0]!.kind).toBe('admission')
  })

  it('caps the merged feed to `limit` (default 5)', () => {
    const reminders = Array.from({ length: 10 }, (_, i) => ({
      noteId: `n${i}`, noteTitle: `Reminder ${i}`, reminderAt: NOW + (i + 1) * DAY,
    }))
    const feed = buildNewsAndDatesFeed({ focusedListings: [], noteReminders: reminders, admissionItems: [], now: NOW })
    expect(feed).toHaveLength(5)
  })

  it('drops a "no_change" severity admissions event from the dated pool (not urgent/important/info)', () => {
    const feed = buildNewsAndDatesFeed({
      focusedListings: [],
      noteReminders: [],
      admissionItems: [admission({ id: 'nc', severity: 'no_change', title: 'No change event', eventDate: '2026-08-03', eventType: 'exam' })],
      now: NOW,
    })
    // Still surfaces as a news row (severity-ranked), just not as a dated entry.
    expect(feed).toHaveLength(1)
    expect(feed[0]!.kind).toBe('news')
  })
})

describe('entryDaysAway on the local day (Asia/Manila, +8h)', () => {
  const PH = 8 * 3_600_000
  const manila = (d: number, h: number, m: number) => Date.UTC(2026, 9, d, h - 8, m)
  const oct1 = Date.UTC(2026, 9, 1) // date-only value
  const oct2 = Date.UTC(2026, 9, 2)

  it.each([[0, 30], [7, 59], [8, 1], [23, 59]])('a date-only exam on 1 Oct is "today" (0) at %i:%i local', (h, m) => {
    expect(entryDaysAway({ kind: 'listing', date: oct1 }, manila(1, h, m), PH)).toBe(0)
  })

  it.each([[0, 30], [7, 59], [8, 1], [23, 59]])('a date-only deadline on 2 Oct is 1 day away at %i:%i local on 1 Oct', (h, m) => {
    expect(entryDaysAway({ kind: 'listing', date: oct2 }, manila(1, h, m), PH)).toBe(1)
    expect(entryDaysAway({ kind: 'admission', date: oct2 }, manila(1, h, m), PH)).toBe(1)
  })

  it.each([[0, 30], [7, 59], [8, 1], [23, 59]])('a reminder at 23:00 local on 1 Oct is today at %i:%i; 00:10 on 2 Oct is tomorrow', (h, m) => {
    expect(entryDaysAway({ kind: 'reminder', date: manila(1, 23, 0) }, manila(1, h, m), PH)).toBe(0)
    expect(entryDaysAway({ kind: 'reminder', date: manila(2, 0, 10) }, manila(1, h, m), PH)).toBe(1)
  })
})
