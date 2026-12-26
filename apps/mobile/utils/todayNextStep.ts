// Pure helpers for the Today screen's "one next step" (redesign M2, direction C).
// No React, no DB — fully unit-testable.

import type { StudyPlanItemKind } from './studyPlan'
import type { AppIconName } from '../components/icons/names'
import { daysUntilDate, localDayOffsetMs } from './localDay'
import type { UnfinishedExam } from '../services/examRuns'

export interface PlanItemLike {
  id: number
  kind: StudyPlanItemKind
  refId: string
  targetCount: number
  completedAt: number | null
}

export interface PlanItemCopy {
  title: string
  detail: string
  route: string
  /** Verb for the one primary button ("Start practice"). */
  actionLabel: string
  icon: AppIconName
}

/** Title, supporting line, destination and button verb for one plan item. */
export function planItemCopy(item: PlanItemLike, topicNameById: Map<string, string>): PlanItemCopy {
  switch (item.kind) {
    case 'srs_review':
      return {
        title: `Review ${item.targetCount} due flashcard${item.targetCount === 1 ? '' : 's'}`,
        detail: 'Keeps your spaced-repetition schedule on track',
        route: '/practice/due',
        actionLabel: 'Review cards',
        icon: 'flashcards',
      }
    case 'topic_practice':
      return {
        title: `Practice ${topicNameById.get(item.refId) ?? 'this topic'}`,
        detail: `${item.targetCount} questions · your weakest area`,
        route: `/practice/${item.refId}`,
        actionLabel: 'Start practice',
        icon: 'drill',
      }
    case 'mock_section':
      return {
        // Opens the exam's full prestart, so it is a whole mock, not a section.
        title: 'Timed mock',
        detail: 'A full, timed dress rehearsal for the real exam',
        route: `/practice/exam/${item.refId}`,
        actionLabel: 'Start mock',
        icon: 'mock',
      }
    case 'diagnostic':
      return {
        title: 'Quick diagnostic',
        detail: 'Find your starting point in a few minutes',
        // The screen picks the exam from the focus list as it is now.
        route: '/practice/diagnostic',
        actionLabel: 'Start diagnostic',
        icon: 'diagnostic',
      }
  }
}

/**
 * About how long a plan item takes, in whole minutes: ~30s a flashcard, ~1 min
 * a question, ~10 min for the diagnostic. Null for a full mock, whose length
 * depends on the exam (the prestart says).
 */
export function planItemMinutes(item: Pick<PlanItemLike, 'kind' | 'targetCount'>): number | null {
  switch (item.kind) {
    case 'srs_review': return Math.max(1, Math.ceil(item.targetCount / 2))
    case 'topic_practice': return Math.max(1, item.targetCount)
    case 'diagnostic': return 10
    case 'mock_section': return null
  }
}

export type NextStep =
  | { kind: 'loading' }
  | { kind: 'error' }
  | ({ kind: 'task'; minutes: number | null } & PlanItemCopy)
  | { kind: 'done'; reason: 'complete' | 'empty'; tomorrowCount: number }

export interface ResumeMock {
  slug: string
  title: string
  answered: number
  total: number
  /** Its clock kept running while the student was away. */
  timed: boolean
  /** A Study Sprint, not the full mock. */
  sprint: boolean
}

/** The mock to go back to: the one touched last whose time has not run out. */
export function pickResumeMock(
  runs: ReadonlyMap<string, UnfinishedExam>,
  names: ReadonlyMap<string, string>,
): ResumeMock | null {
  let latest: [string, UnfinishedExam] | null = null
  for (const entry of runs) {
    if (entry[1].expired) continue
    if (!latest || entry[1].updatedAt > latest[1].updatedAt) latest = entry
  }
  if (!latest) return null
  const [slug, run] = latest
  return { slug, title: names.get(slug) ?? slug.toUpperCase(), answered: run.answered, total: run.total, timed: run.timed, sprint: run.sprint }
}

function resumeCopy(r: ResumeMock): PlanItemCopy {
  return {
    title: `Finish your ${r.title} ${r.sprint ? 'Study Sprint' : 'mock'}`,
    detail: `${r.answered} of ${r.total} answered. ${r.timed ? 'The clock is still running.' : 'Your answers are saved.'}`,
    route: `/practice/exam/${r.slug}?resume=1`,
    actionLabel: r.sprint ? 'Resume sprint' : 'Resume mock',
    icon: r.sprint ? 'sprint' : 'mock',
  }
}

export interface PickNextStepInput {
  /** An unfinished mock; null = none, undefined = not read yet. */
  resume: ResumeMock | null | undefined

  items: PlanItemLike[]
  loading: boolean
  error: boolean
  tomorrowItemCount: number
  topicNameById: Map<string, string>
}

/**
 * The single thing Today and Practice ask the student to do: finish the mock
 * they left, else the first plan item not yet done. Stale items beat an error (the student can still act on them).
 */
export function pickNextStep({ items, loading, error, tomorrowItemCount, topicNameById, resume }: PickNextStepInput): NextStep {
  if (resume) return { kind: 'task', minutes: null, ...resumeCopy(resume) }
  if (loading || resume === undefined) return { kind: 'loading' }
  if (items.length === 0) {
    if (error) return { kind: 'error' }
    return { kind: 'done', reason: 'empty', tomorrowCount: tomorrowItemCount }
  }
  const next = items.find(i => i.completedAt == null)
  if (!next) return { kind: 'done', reason: 'complete', tomorrowCount: tomorrowItemCount }
  return { kind: 'task', minutes: planItemMinutes(next), ...planItemCopy(next, topicNameById) }
}

export interface CountdownListingLike {
  slug: string
  title: string
  type: string
  examDate: number | null
}

export interface Countdown {
  slug: string
  title: string
  /** Whole local calendar days until the exam date; 0 all through exam day. */
  days: number
  dateMs: number
}

/**
 * The one focused-exam countdown: the soonest upcoming exam in Focus.
 * Exam dates are date-only values (stored at UTC midnight of the calendar
 * date), so they are compared against the LOCAL calendar day — an exam is 0
 * days away all through its own day and gone the next. `offsetMs` pins the
 * zone for tests (default: the device's).
 */
export function pickCountdown(
  listings: CountdownListingLike[],
  now: number,
  offsetMs: number = localDayOffsetMs(),
): Countdown | null {
  let best: Countdown | null = null
  for (const l of listings) {
    if (l.type !== 'exam' || l.examDate == null) continue
    const days = daysUntilDate(l.examDate, now, offsetMs)
    if (days < 0) continue
    if (best && l.examDate >= best.dateMs) continue
    best = { slug: l.slug, title: l.title, days, dateMs: l.examDate }
  }
  return best
}

/**
 * Every upcoming focused exam with a date, soonest first (all of them unless
 * a `limit` is given):
 * the countdown tiles. Same calendar-day rules as pickCountdown.
 */
export function pickCountdowns(
  listings: CountdownListingLike[],
  now: number,
  offsetMs: number = localDayOffsetMs(),
  limit = Infinity,
): Countdown[] {
  const out: Countdown[] = []
  for (const l of listings) {
    if (l.type !== 'exam' || l.examDate == null) continue
    const days = daysUntilDate(l.examDate, now, offsetMs)
    if (days < 0) continue
    out.push({ slug: l.slug, title: l.title, days, dateMs: l.examDate })
  }
  return out.sort((a, b) => a.dateMs - b.dateMs).slice(0, limit)
}
