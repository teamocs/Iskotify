import type { SubjectPreparednessEntry } from './subjectPreparedness'
import type { ResolvedMissedTopic } from '../services/analyticsAggregates'
import { DIAGNOSTIC_SUBTESTS } from './diagnosticExam'
import { upcatInFocus, upcatSubtestHref } from './practiceQuickStart'

export interface ProgressInsight {
  title: string
  body: string
  actionLabel: string
  href: string
}

export interface ProgressInsightInput {
  /** The exam the numbers are filtered to, or every exam. */
  scope: string | 'overall'
  /** Readiness by subject, lowest first, subjects not started last. */
  subjects: readonly SubjectPreparednessEntry[]
  missedTopics: readonly ResolvedMissedTopic[]
  focusSlugs: readonly string[]
}

export function missedTopicDetail(m: Pick<ResolvedMissedTopic, 'wrongCount' | 'skipCount'>): string {
  return `${m.wrongCount} wrong${m.skipCount > 0 ? `, ${m.skipCount} skipped` : ''}`
}

export function missedTopicHref(topicId: string, listingSlug: string): string {
  return listingSlug ? `/practice/${topicId}?listingSlug=${encodeURIComponent(listingSlug)}` : `/practice/${topicId}`
}

/**
 * What the numbers on Progress point to: one sentence and one thing to do.
 * Readiness by subject covers every exam, so with one exam picked only its own
 * mistakes count. Null when there is nothing true to say.
 */
export function progressInsight({ scope, subjects, missedTopics, focusSlugs }: ProgressInsightInput): ProgressInsight | null {
  const overall = scope === 'overall'
  const started = subjects.filter(s => s.pct != null)
  const lowest = overall ? started[0] : undefined
  if (lowest) {
    // The UPCAT drill is for UPCAT students; everyone else gets the subject's topics.
    const drill = upcatInFocus(focusSlugs) && DIAGNOSTIC_SUBTESTS.includes(lowest.name)
    return {
      title: started.length > 1 ? `${lowest.name} is your lowest subject` : `${lowest.name} is at ${lowest.pct}%`,
      body: started.length > 1
        ? `${lowest.pct}% correct in your latest answers. A short set here helps the most.`
        : 'Practice another subject too, to see where your time helps the most.',
      actionLabel: `Practice ${lowest.name}`,
      href: drill ? upcatSubtestHref(lowest.name) : `/subjects/${encodeURIComponent(lowest.id)}`,
    }
  }
  const missed = missedTopics.find(m => m.destination)
  if (missed?.destination) {
    return {
      title: `You miss ${missed.label} most often`,
      body: `${missedTopicDetail(missed)}. A short review here helps the most.`,
      actionLabel: `Review ${missed.label}`,
      href: missedTopicHref(missed.destination.topicId, missed.destination.listingSlug),
    }
  }
  if (!overall) return null
  return {
    title: 'A few more answers to go',
    body: 'After about 10 answers in a subject, this shows where your time helps the most.',
    actionLabel: 'Keep practicing',
    href: '/(tabs)/practice',
  }
}
