import type { Listing } from '@iskotify/utils'

const MANILA_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Manila',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Current calendar date in Asia/Manila as YYYY-MM-DD. */
export function todayManilaIso(now: Date = new Date()): string {
  return MANILA_DATE_FORMATTER.format(now)
}

/**
 * Filter listings for the landing page's "Open right now" showcase:
 * excludes explicitly closed listings and rows whose deadline (or exam_date
 * when no deadline is set) is already in the past in Manila time.
 */
export function filterOpenListings(listings: Listing[], todayIso: string = todayManilaIso()): Listing[] {
  return listings.filter((listing) => {
    if (listing.status === 'closed') return false
    const dateStr = (listing.deadline ?? (listing.type === 'exam' ? listing.exam_date : null) ?? '').slice(0, 10)
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr) && dateStr < todayIso) return false
    return true
  })
}
