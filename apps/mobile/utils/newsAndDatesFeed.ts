// Pure helper for Today's "Coming up" (NewsAndDates). No React, no DB.
//
// Dated entries (focused-listing dates, note reminders, future admissions
// events) lead, soonest first. At most ONE undated admissions update follows,
// the most severe and recent, by its title only. An update whose event date
// has passed is never included: installed apps keep rows that were deleted on
// the server, so this filter is what keeps old news off Today.

import { upcomingEvents, sortBySeverityThenDate } from './admissionsFeed'
import type { FeedItem } from './admissionsFeed'
import { firstSourceHost } from './newsSources'
import { calendarDayIndex, daysUntilDate, localDateISO, localDayIndex, localDayOffsetMs } from './localDay'

export type FeedEntryKind = 'listing' | 'reminder' | 'admission' | 'news'

export interface MergedFeedEntry {
  key: string
  kind: FeedEntryKind
  title: string
  /** 'Exam' | 'Deadline' | 'Reminder' | 'Event' for dated entries; 'News' for an undated update. */
  label: string
  /** Epoch ms for dated entries; null for 'news' (no actionable date). */
  date: number | null
  severity?: string
  /** Navigation hint: listing slug / note id / admission schoolSlug, as applicable. */
  slug?: string | null
  eventType?: string | null
  /** Host of the official source ("sei.dost.gov.ph") when the data has one; never invented. */
  sourceHost?: string | null
}

export interface FocusedListingLike {
  slug: string
  title: string
  type: string
  examDate: number | null
  deadline: number | null
  /** The listing's official page (listings.external_url), if any. */
  sourceUrl?: string | null
}

export interface NoteReminderLike {
  noteId: string
  noteTitle: string
  reminderAt: number
}

export const NEWS_AND_DATES_LIMIT = 5

export interface BuildNewsAndDatesFeedOpts {
  focusedListings: FocusedListingLike[]
  noteReminders: NoteReminderLike[]
  admissionItems: FeedItem[]
  /** Clock for "future only" filtering. Defaults to Date.now(). */
  now?: number
  /** Day-boundary offset (ms) — defaults to the device's; tests pin +8h. */
  offsetMs?: number
  limit?: number
  /** Exam dates already show as countdown tiles: list an exam's application deadline instead. */
  examsOnTiles?: boolean
}

/** Undated updates on Today; Explore has the full news. */
const MAX_NEWS = 1

/** The update is about a day before today. ISO dates compare as text. */
function isOver(item: FeedItem, todayISO: string): boolean {
  return !!item.eventDate && item.eventDate.slice(0, 10) < todayISO
}

export function buildNewsAndDatesFeed(opts: BuildNewsAndDatesFeedOpts): MergedFeedEntry[] {
  const now = opts.now ?? Date.now()
  const limit = opts.limit ?? NEWS_AND_DATES_LIMIT
  const offsetMs = opts.offsetMs ?? localDayOffsetMs()
  const today = localDayIndex(now, offsetMs)
  // Reminders carry a real instant; listing and admissions dates are date-only
  // (UTC midnight of the calendar date) and stay ahead through their whole local day.
  const isStillAhead = (e: { kind: FeedEntryKind; date: number | null }): boolean =>
    e.date != null && (e.kind === 'reminder' ? e.date >= now : calendarDayIndex(e.date) >= today)

  const listingEntries: MergedFeedEntry[] = opts.focusedListings
    .map(l => {
      const isExam = l.type === 'exam'
      const examDate = isExam && opts.examsOnTiles ? null : l.examDate
      const date = isExam ? (examDate ?? l.deadline) : (l.deadline ?? l.examDate)
      return {
        key: `listing-${l.slug}`,
        kind: 'listing' as const,
        title: l.title,
        label: isExam && examDate != null ? 'Exam' : 'Deadline',
        date,
        slug: l.slug,
        sourceHost: firstSourceHost(l.sourceUrl ?? null) ?? undefined,
      }
    })
    .filter(isStillAhead)

  const reminderEntries: MergedFeedEntry[] = opts.noteReminders
    .map(r => ({
      key: `reminder-${r.noteId}`,
      kind: 'reminder' as const,
      title: r.noteTitle || 'Untitled note',
      label: 'Reminder',
      date: r.reminderAt as number | null,
      slug: r.noteId,
    }))
    .filter(isStillAhead)

  // Future admissions events (urgent/important/info) folded in as dated entries.
  // `nowISO` keeps upcomingEvents' "future" check pinned to the injected clock
  // (not the real wall clock) so this function stays deterministic under test.
  const nowISO = localDateISO(now, offsetMs)
  const futureEvents = upcomingEvents(opts.admissionItems, nowISO).filter(
    item => item.severity === 'urgent' || item.severity === 'important' || item.severity === 'info',
  )
  const admissionEntries: MergedFeedEntry[] = futureEvents
    .filter(item => item.eventDate != null)
    .map(item => {
      const ms = new Date(`${item.eventDate!}T00:00:00Z`).getTime()
      return {
        key: `admission-${item.id}`,
        kind: 'admission' as const,
        title: item.title,
        label: item.eventType === 'exam' ? 'Exam' : item.eventType === 'deadline' ? 'Deadline' : 'Event',
        date: ms,
        slug: item.schoolSlug ?? null,
        eventType: item.eventType ?? null,
        sourceHost: firstSourceHost(item.sources) ?? undefined,
      }
    })
    // Don't double-count an admissions event that lands on the same date as an
    // already-tracked listing date, here or on a countdown tile.
    .filter(a => !listingEntries.some(l => l.date === a.date)
      && !(opts.examsOnTiles && opts.focusedListings.some(l => l.type === 'exam' && l.examDate === a.date)))

  const dated = [...listingEntries, ...reminderEntries, ...admissionEntries]
    .filter(isStillAhead)
    .sort((a, b) => (a.date ?? 0) - (b.date ?? 0))

  // News: what is left once dated events and anything already over are out.
  const usedAdmissionIds = new Set(futureEvents.map(e => e.id))
  const newsEntries: MergedFeedEntry[] = sortBySeverityThenDate(opts.admissionItems)
    .filter(item => !usedAdmissionIds.has(item.id) && !isOver(item, nowISO))
    .slice(0, MAX_NEWS)
    .map(item => ({
      key: `news-${item.id}`,
      kind: 'news' as const,
      title: item.title,
      label: 'News',
      date: null,
      severity: item.severity,
      slug: item.schoolSlug ?? null,
      sourceHost: firstSourceHost(item.sources) ?? undefined,
    }))

  return [...dated, ...newsEntries].slice(0, limit)
}

/**
 * Whole local calendar days from `now` to a dated feed entry (0 = today).
 * Reminders are real instants (local-day difference); listing/admission dates
 * are date-only values stored as UTC midnight (their calendar date is what counts).
 */
export function entryDaysAway(
  entry: { kind: FeedEntryKind; date: number },
  now: number = Date.now(),
  offsetMs: number = localDayOffsetMs(),
): number {
  return entry.kind === 'reminder'
    ? localDayIndex(entry.date, offsetMs) - localDayIndex(now, offsetMs)
    : daysUntilDate(entry.date, now, offsetMs)
}
