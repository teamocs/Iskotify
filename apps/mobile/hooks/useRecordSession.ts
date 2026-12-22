import { useDb } from './useDb'
import { practiceSessions } from '../db/schema'
import { schedulePushUserData } from '../services/sync'
import { invalidate } from '../services/queryCache'
import { scheduleWebPersist } from '../db/webPersist'
import { capture } from '../lib/analytics'
import { markPlanItemsDoneForSession } from '../services/studyPlan'

import type { SessionKind } from '../utils/sessionKind'
export type { SessionKind }

export interface SessionParams {
  listingSlug: string
  topicId: string
  deckId: string
  score: number
  total: number
  startTime: number
  /** Time actually spent, when the run could stop its clock (else completedAt - startTime). */
  activeMs?: number
  subtest?: string
  kind: SessionKind
  /** Shared by every row of one sitting (mock/diagnostic write one row per
   *  section). Defaults to startTime — pass the SITTING's start explicitly
   *  when startTime differs per row. */
  attemptKey?: number
}

export interface SessionRecord {
  listingSlug: string
  topicId: string
  deckId: string
  score: number
  total: number
  durationSecs: number
  completedAt: number
  subtest: string | null
  kind: SessionKind
  attemptKey: number
}

export function buildSessionRecord(params: SessionParams): SessionRecord {
  const completedAt = Date.now()
  return {
    listingSlug: params.listingSlug,
    topicId: params.topicId,
    deckId: params.deckId,
    score: params.score,
    total: params.total,
    durationSecs: Math.round((params.activeMs ?? completedAt - params.startTime) / 1000),
    completedAt,
    subtest: params.subtest ?? null,
    kind: params.kind,
    attemptKey: params.attemptKey ?? params.startTime,
  }
}

export function useRecordSession() {
  const db = useDb()

  async function recordSession(params: SessionParams): Promise<void> {
    const record = buildSessionRecord(params)
    await db.insert(practiceSessions).values(record)
    capture('practice_session_completed', {
      listingSlug: record.listingSlug || null,
      topicId: record.topicId,
      subtest: record.subtest,
      kind: record.kind,
      score: record.score,
      total: record.total,
      pct: record.total > 0 ? Math.round((record.score / record.total) * 100) : 0,
      durationSecs: record.durationSecs,
    })
    scheduleWebPersist()
    // Invalidate caches so home/analytics screens reflect the new session
    invalidate('analytics:')
    invalidate('home:')
    invalidate('practice:')
    // Task I: best-effort "Today's Plan" mark-done bookkeeping. Fire-and-forget
    // — the real practiceSessions row above is already committed, so a failure
    // here must never surface to the caller (same convention as the
    // pushUserData backup below).
    void markPlanItemsDoneForSession(db, {
      topicId: record.topicId,
      listingSlug: record.listingSlug,
      subtest: record.subtest,
      kind: record.kind,
    }).catch(err => console.warn('[recordSession] plan bookkeeping failed:', err))
    // Best-effort backup to Supabase if signed in. Don't block the UI on this.
    schedulePushUserData(db)
  }

  return { recordSession }
}
