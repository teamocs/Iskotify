import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { useFocusEffect } from 'expo-router'
import { InteractionManager } from 'react-native'
import { useDb } from './useDb'
import { subscribe } from '../services/queryCache'
import {
  gatherPlanInputs, getPlanItemsForDate, persistPlanItems, markPlanItemDone, markPlanItemOpen, getTomorrowDueSrsCount,
  removeOpenDiagnostic, type StudyPlanItemRow,
} from '../services/studyPlan'
import type { DrizzleClient } from '../db/client'
import { generateStudyPlan, formatPlanDate, type StudyPlanItemKind } from '../utils/studyPlan'

export interface StudyPlanItem {
  id: number
  kind: StudyPlanItemKind
  refId: string
  targetCount: number
  completedAt: number | null
}

export interface UseStudyPlanResult {
  items: StudyPlanItem[]
  loading: boolean
  /** The last load failed (Today shows an ErrorState with a retry). */
  error: boolean
  /** Items exist for today AND every one is completed. */
  allDone: boolean
  /** Rough size of tomorrow's plan, shown in the all-caught-up state. 0 when unknown/none. */
  tomorrowItemCount: number
  /** Optimistic check-off. Resolves true once saved; false when the write
   *  failed and the item was reverted from the DB (the UI announces it). */
  markComplete: (id: number) => Promise<boolean>
  /** Takes a tick back, saved and reverted the same way. */
  markIncomplete: (id: number) => Promise<boolean>
  refresh: () => Promise<void>
}

const EMPTY_ITEMS: StudyPlanItem[] = []

type DayPlan = { rows: StudyPlanItemRow[]; tomorrowItemCount: number }

/** Today's rows, generated and saved when the day has none yet. */
async function readDayPlan(db: DrizzleClient, planDate: string, today: Date): Promise<DayPlan> {
  const saved = await getPlanItemsForDate(db, planDate)
  // A first diagnostic may be a guess: on a new device the plan is made before
  // the student's history arrives. It stays only while there is still none.
  const guess = saved.length === 1 && saved[0]!.kind === 'diagnostic' && saved[0]!.completedAt == null ? saved[0]! : null
  if (saved.length > 0 && !guess) return { rows: saved, tomorrowItemCount: 0 }

  const now = today.getTime()
  const input = await gatherPlanInputs(db, today)
  const drafts = generateStudyPlan(input)
  if (guess) {
    if (drafts[0]?.kind === 'diagnostic') return { rows: saved, tomorrowItemCount: 0 }
    await removeOpenDiagnostic(db, guess.id)
  }
  const rows = await persistPlanItems(db, planDate, drafts, now)
  if (drafts.length > 0) return { rows, tomorrowItemCount: 0 }

  // All caught up today: preview tomorrow's rough size. Weak topics don't have
  // a "due by when" clock (accuracy doesn't shift overnight), and this branch
  // only runs when weakTopics is already empty (utils/studyPlan.ts's noSignal),
  // so the one signal that can differ tomorrow is the due-SRS count, re-fetched
  // as of this time tomorrow (getTomorrowDueSrsCount routes through the same
  // getDueCounts query today's count uses). Never persisted, purely a hint.
  const tomorrow = new Date(now + 86_400_000)
  const dueSrsCount = await getTomorrowDueSrsCount(db, tomorrow)
  return { rows, tomorrowItemCount: generateStudyPlan({ ...input, today: tomorrow, dueSrsCount }).length }
}

/**
 * Today and Practice both show the plan and reload on the same signals: they
 * share one read, so a new day is never generated twice.
 */
const readsInFlight = new WeakMap<DrizzleClient, { planDate: string; read: Promise<DayPlan> }>()

function loadDayPlan(db: DrizzleClient, today: Date): Promise<DayPlan> {
  const planDate = formatPlanDate(today)
  const current = readsInFlight.get(db)
  if (current?.planDate === planDate) return current.read
  const read = readDayPlan(db, planDate, today).finally(() => {
    if (readsInFlight.get(db)?.read === read) readsInFlight.delete(db)
  })
  readsInFlight.set(db, { planDate, read })
  return read
}

/**
 * useStudyPlan (Task I) — generates/loads today's "Today's Plan" items,
 * idempotently per calendar day: if study_plan_items already has rows for
 * today's planDate, they're loaded as-is; otherwise a fresh plan is generated
 * via utils/studyPlan.ts's generateStudyPlan() (fed by
 * services/studyPlan.ts's gatherPlanInputs) and persisted.
 *
 * Completion has two paths:
 *   - Manual check-off via markComplete(), taken back by markIncomplete()
 *     (both optimistic, reconciled on failure).
 *   - Automatic: hooks/useRecordSession.ts and hooks/useRecordSrs.ts call
 *     services/studyPlan.ts's markPlanItemsDoneForSession /
 *     markPlanItemsDoneForSrsReview as fire-and-forget bookkeeping after a
 *     real session/review commits. Those writes invalidate the 'home:'
 *     cache prefix, which this hook is subscribed to, so a session completed
 *     from any screen refreshes the fold without a manual re-open.
 */
export function useStudyPlan(): UseStudyPlanResult {
  const db = useDb()
  const [items, setItems] = useState<StudyPlanItem[]>(EMPTY_ITEMS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [tomorrowItemCount, setTomorrowItemCount] = useState(0)
  const isMountedRef = useRef(true)
  const generatingRef = useRef(false)

  const load = useCallback(async () => {
    if (generatingRef.current) return
    generatingRef.current = true
    try {
      const { rows, tomorrowItemCount: tomorrow } = await loadDayPlan(db, new Date())
      if (isMountedRef.current) {
        setItems(rows.map(r => ({
          id: r.id, kind: r.kind, refId: r.refId, targetCount: r.targetCount, completedAt: r.completedAt,
        })))
        setTomorrowItemCount(tomorrow)
        setError(false)
        setLoading(false)
      }
    } catch (e) {
      console.error('[useStudyPlan] load error:', e)
      if (isMountedRef.current) { setError(true); setLoading(false) }
    } finally {
      generatingRef.current = false
    }
  }, [db])

  useEffect(() => {
    isMountedRef.current = true
    return () => { isMountedRef.current = false }
  }, [])

  // A completed session/review elsewhere invalidates 'home:' (see
  // hooks/useRecordSession.ts / useRecordSrs.ts) — reload so the fold
  // reflects the new completedAt without the user reopening the screen.
  useEffect(() => {
    const unsub = subscribe('home:', () => { void load() })
    return unsub
  }, [load])

  useFocusEffect(useCallback(() => {
    InteractionManager.runAfterInteractions(() => { void load() })
  }, [load]))

  const markComplete = useCallback(async (id: number): Promise<boolean> => {
    const completedAt = Date.now()
    setItems(prev => prev.map(it => (it.id === id && it.completedAt == null) ? { ...it, completedAt } : it))
    try {
      await markPlanItemDone(db, id, completedAt)
      return true
    } catch (e) {
      console.error('[useStudyPlan] markComplete error:', e)
      await load() // resync with the DB on failure rather than trust the optimistic update
      return false
    }
  }, [db, load])

  const markIncomplete = useCallback(async (id: number): Promise<boolean> => {
    setItems(prev => prev.map(it => it.id === id ? { ...it, completedAt: null } : it))
    try {
      await markPlanItemOpen(db, id)
      return true
    } catch (e) {
      console.error('[useStudyPlan] markIncomplete error:', e)
      await load()
      return false
    }
  }, [db, load])

  const allDone = items.length > 0 && items.every(i => i.completedAt != null)

  return useMemo(() => ({
    items, loading, error, allDone, tomorrowItemCount, markComplete, markIncomplete, refresh: load,
  }), [items, loading, error, allDone, tomorrowItemCount, markComplete, markIncomplete, load])
}
