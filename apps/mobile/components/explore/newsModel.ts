import { daysUntil, sortBySeverityThenDate, type FeedItem } from '../../utils/admissionsFeed'
import { localDateISO } from '../../utils/localDay'

/**
 * Which admissions news is still current. Pure, so it is tested on its own.
 */

/** How long an announcement without an event date still counts as current. */
export const RECENT_DAYS = 30

/** True once the day the news is about has gone by. */
export function isPastNews(item: FeedItem, todayISO: string = localDateISO(Date.now())): boolean {
  return item.eventDate != null && daysUntil(item.eventDate.slice(0, 10), todayISO) < 0
}

/**
 * Current news is about a day still ahead, or names no day and was reported in
 * the last month. Anything else belongs to the full list only.
 */
export function isCurrentNews(item: FeedItem, todayISO: string = localDateISO(Date.now())): boolean {
  if (item.eventDate != null) return !isPastNews(item, todayISO)
  return daysUntil(item.reportDate.slice(0, 10), todayISO) >= -RECENT_DAYS
}

/** The whole feed: current news by severity, then the rest, newest report first. */
export function orderNews(items: FeedItem[], todayISO: string = localDateISO(Date.now())): { current: FeedItem[]; older: FeedItem[] } {
  const current = sortBySeverityThenDate(items.filter(i => isCurrentNews(i, todayISO)))
  const older = items
    .filter(i => !isCurrentNews(i, todayISO))
    .sort((a, b) => b.reportDate.localeCompare(a.reportDate))
  return { current, older }
}
