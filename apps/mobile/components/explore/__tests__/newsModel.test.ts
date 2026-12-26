import { isCurrentNews, isPastNews, orderNews } from '../newsModel'
import type { FeedItem } from '../../../utils/admissionsFeed'

const TODAY = '2026-12-26'
const item = (over: Partial<FeedItem>): FeedItem => ({
  id: 'x', reportDate: TODAY, severity: 'info', title: 'T', body: '', eventDate: null, eventType: null,
  schoolName: null, actionRequired: null, sources: [], ...over,
})

describe('which news is current', () => {
  it('an event is past the day after it, not on the day', () => {
    expect(isPastNews(item({ eventDate: '2026-12-25' }), TODAY)).toBe(true)
    expect(isPastNews(item({ eventDate: TODAY }), TODAY)).toBe(false)
    expect(isPastNews(item({ eventDate: null, reportDate: '2020-01-01' }), TODAY)).toBe(false)
  })

  it('an event ahead is current however long ago it was reported; a past one never is', () => {
    expect(isCurrentNews(item({ eventDate: '2027-02-01', reportDate: '2026-01-01' }), TODAY)).toBe(true)
    expect(isCurrentNews(item({ eventDate: '2026-12-25', reportDate: TODAY }), TODAY)).toBe(false)
  })

  it('undated news stays current for thirty days; without a report date it is not', () => {
    expect(isCurrentNews(item({ reportDate: '2026-11-26' }), TODAY)).toBe(true)
    expect(isCurrentNews(item({ reportDate: '2026-11-25' }), TODAY)).toBe(false)
    expect(isCurrentNews(item({ reportDate: '' }), TODAY)).toBe(false)
  })

  it('orders current news by severity and the rest by newest report, losing nothing', () => {
    const { current, older } = orderNews([
      item({ id: 'old', reportDate: '2025-01-01', severity: 'urgent' }),
      item({ id: 'info' }),
      item({ id: 'passed', reportDate: '2026-12-20', eventDate: '2026-12-21', severity: 'urgent' }),
      item({ id: 'urgent', severity: 'urgent' }),
    ], TODAY)
    expect(current.map(i => i.id)).toEqual(['urgent', 'info'])
    expect(older.map(i => i.id)).toEqual(['passed', 'old'])
  })
})
