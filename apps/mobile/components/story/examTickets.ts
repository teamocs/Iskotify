/**
 * What the ticket after the exam step can honestly say about each pick: a day
 * count only for a date that is still ahead, never a date that has passed or
 * was never announced. Pure.
 */
import { daysUntilDate } from '../../utils/localDay'

export interface DatedListing { slug: string; title: string; exam_date: string | null }
export interface TicketPick { slug: string; title: string; detail?: string }
export interface Ticket extends TicketPick {
  /** Whole days left, or null when there is no upcoming date. */
  days: number | null
  /** 'January 17, 2027' */
  date: string | null
}

export function examTickets(picks: TicketPick[], listings: DatedListing[], now: number, offsetMs?: number): Ticket[] {
  const bySlug = new Map(listings.map(l => [l.slug, l]))
  // Two campuses with one exam (UPCAT) are one ticket that names both.
  const merged = new Map<string, TicketPick>()
  for (const p of picks) {
    const seen = merged.get(p.slug)
    merged.set(p.slug, seen ? { ...seen, detail: [seen.detail, p.detail].filter(Boolean).join(', ') || undefined } : p)
  }
  return [...merged.values()]
    .map(p => {
      const ms = Date.parse(`${(bySlug.get(p.slug)?.exam_date ?? '').slice(0, 10)}T00:00:00Z`)
      const days = Number.isFinite(ms) ? daysUntilDate(ms, now, offsetMs) : -1
      if (days < 0) return { ...p, days: null, date: null }
      return {
        ...p, days,
        date: new Date(ms).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }),
      }
    })
    // The nearest date first; picks without one keep their order after it.
    .sort((a, b) => (a.days ?? Infinity) - (b.days ?? Infinity) || 0)
}
