/**
 * services/studyPlan.ts
 *
 * DB-facing half of Task I's "Today's Plan": gathers the inputs
 * utils/studyPlan.ts's generateStudyPlan() needs, persists the generated
 * items, and marks items done when a matching practice session / SRS review
 * completes. Kept separate from hooks/useStudyPlan.ts so the fire-and-forget
 * mark-done calls can be wired directly into hooks/useRecordSession.ts and
 * hooks/useRecordSrs.ts without a circular hook→hook dependency.
 *
 * Pure DB reads/writes (no React) so this is unit-testable under the
 * real-SQLite services Jest project, same convention as homeAggregates.ts /
 * srsAggregates.ts.
 */

import { asc, eq, and, isNull } from 'drizzle-orm'
import { studyPlanItems, focusListings, listings as listingsTable } from '../db/schema'
import type { DrizzleClient } from '../db/client'
import { getDueCounts } from './srsAggregates'
import { listRunnableBlueprints } from './examBlueprints'
import { getWeakTopicStats, getTopicNames, getPracticeDayIndices } from './homeAggregates'
import { pickWeakTopics } from '../utils/weakness'
import { focusContentSlug, isSchoolFocusSlug } from '../utils/focusSlug'
import { practiceFocusExam, UPCAT_SLUG } from '../utils/practiceQuickStart'
import { scheduleWebPersist } from '../db/webPersist'
import { schedulePushUserData } from './pushScheduler'
import {
  itemMatchesSession, itemMatchesSrsReview, formatPlanDate,
  type GenerateStudyPlanInput, type StudyPlanItemDraft, type StudyPlanItemKind,
  type SessionCompletionSignal,
} from '../utils/studyPlan'

export interface StudyPlanItemRow {
  id: number
  planDate: string
  kind: StudyPlanItemKind
  refId: string
  targetCount: number
  completedAt: number | null
  createdAt: number
}

function toRow(r: typeof studyPlanItems.$inferSelect): StudyPlanItemRow {
  return {
    id: r.id,
    planDate: r.planDate,
    kind: r.kind as StudyPlanItemKind,
    refId: r.refId,
    targetCount: r.targetCount,
    completedAt: r.completedAt,
    createdAt: r.createdAt,
  }
}

/** Every plan item for one calendar day ('YYYY-MM-DD'), insertion order. */
export async function getPlanItemsForDate(db: DrizzleClient, planDate: string): Promise<StudyPlanItemRow[]> {
  const rows = await db.select().from(studyPlanItems)
    .where(eq(studyPlanItems.planDate, planDate))
    .orderBy(asc(studyPlanItems.id))
  return rows.map(toRow)
}

/**
 * gatherPlanInputs — builds generateStudyPlan()'s input from live DB state.
 * `today` is passed straight through to the generator; this function itself
 * still reads Date.now() implicitly only via its callers (getDueCounts
 * defaults `now` to Date.now() when not passed — callers here always pass
 * `today.getTime()` explicitly so the whole read is pinned to one instant).
 */
export async function gatherPlanInputs(db: DrizzleClient, today: Date): Promise<GenerateStudyPlanInput> {
  const now = today.getTime()

  const [dueCounts, weakStats, topicNames, dayIndices, focusedRows, runnable] = await Promise.all([
    getDueCounts(db, now),
    getWeakTopicStats(db),
    getTopicNames(db),
    getPracticeDayIndices(db),
    db.select({
      slug: focusListings.listingSlug,
      priority: focusListings.priority,
      examDate: listingsTable.examDate,
    }).from(focusListings)
      .leftJoin(listingsTable, eq(listingsTable.slug, focusListings.listingSlug))
      .orderBy(asc(focusListings.priority)),
    listRunnableBlueprints(db),
  ])

  const topicMap = new Map(topicNames.map(t => [t.id, t.name]))
  // Shared weak rule (<60% over >= MIN_SAMPLE answers) — same as Home and Practice.
  const weakTopics = pickWeakTopics(weakStats, topicMap)

  // Nearest focused exam WITH a future date. School-level focus entries
  // ("school:<id>") have no exam date of their own and are skipped.
  const upcoming = focusedRows
    .filter(r => !isSchoolFocusSlug(r.slug) && r.examDate != null && r.examDate > now)
    .sort((a, b) => a.examDate! - b.examDate!)
  const nearest = upcoming[0] ?? null
  // The weekly mock item opens /practice/exam/<slug>: only an exam whose mock
  // can actually run (a published blueprint with questions) gets one, never
  // the "This mock isn't ready yet" dead end.
  const runnableSlugs = new Set(runnable.map(b => b.slug))
  const mockExam = upcoming.find(r => runnableSlugs.has(r.slug)) ?? null

  // The same exam Practice works for (a school studies the general entrance exam).
  const focusExam = practiceFocusExam(focusedRows.map(r => r.slug), [...runnableSlugs])
  const content = focusExam == null ? UPCAT_SLUG : focusContentSlug(focusExam)
  const hasDiagnostic = content === UPCAT_SLUG || runnableSlugs.has(content)

  return {
    today,
    earliestExamDate: nearest?.examDate ?? null,
    dueSrsCount: dueCounts.total,
    weakTopics,
    hasAnyReadinessData: dayIndices.length > 0,
    hasDiagnostic,
    mockSectionRefId: mockExam?.slug ?? null,
  }
}

/**
 * getTomorrowDueSrsCount — how many flashcards will be due by this time
 * tomorrow, for the "N more tomorrow" preview shown when today's plan is
 * empty (see hooks/useStudyPlan.ts). Routes through getDueCounts exactly
 * like today's real dueSrsCount does — getDueCounts/getDueFlashcards' `now`
 * cutoff is a generic point-in-time, not necessarily "right now", so passing
 * a future instant here reuses the SAME dedupeByStem-aware query rather than
 * standing up a second, drift-prone due-count query.
 */
export async function getTomorrowDueSrsCount(db: DrizzleClient, tomorrow: Date): Promise<number> {
  const counts = await getDueCounts(db, tomorrow.getTime())
  return counts.total
}

/** Persists a freshly-generated draft plan for `planDate`. Returns the inserted rows. */
export async function persistPlanItems(
  db: DrizzleClient,
  planDate: string,
  drafts: StudyPlanItemDraft[],
  now: number,
): Promise<StudyPlanItemRow[]> {
  if (drafts.length === 0) return []
  const values = drafts.map(d => ({
    planDate, kind: d.kind, refId: d.refId, targetCount: d.targetCount,
    completedAt: null, createdAt: now,
  }))
  await db.insert(studyPlanItems).values(values)
  scheduleWebPersist()
  schedulePushUserData(db)
  return getPlanItemsForDate(db, planDate)
}

/** Takes out a first diagnostic nobody has done yet (hooks/useStudyPlan replaces it). */
export async function removeOpenDiagnostic(db: DrizzleClient, id: number): Promise<void> {
  await db.delete(studyPlanItems)
    .where(and(eq(studyPlanItems.id, id), eq(studyPlanItems.kind, 'diagnostic'), isNull(studyPlanItems.completedAt)))
  scheduleWebPersist()
  schedulePushUserData(db)
}

/** Manual check-off — sets completedAt if not already set (idempotent). */
export async function markPlanItemDone(db: DrizzleClient, id: number, now: number = Date.now()): Promise<void> {
  await db.update(studyPlanItems)
    .set({ completedAt: now })
    .where(and(eq(studyPlanItems.id, id), isNull(studyPlanItems.completedAt)))
  scheduleWebPersist()
  schedulePushUserData(db)
}

/** Take a tick back: the task is open again. */
export async function markPlanItemOpen(db: DrizzleClient, id: number): Promise<void> {
  await db.update(studyPlanItems).set({ completedAt: null }).where(eq(studyPlanItems.id, id))
  scheduleWebPersist()
  schedulePushUserData(db)
}

async function openItemsForToday(db: DrizzleClient, now: number) {
  const planDate = formatPlanDate(new Date(now))
  return db.select().from(studyPlanItems)
    .where(and(eq(studyPlanItems.planDate, planDate), isNull(studyPlanItems.completedAt)))
}

/**
 * markPlanItemsDoneForSession — best-effort bookkeeping called from
 * hooks/useRecordSession.ts AFTER the real practice_sessions row is
 * committed. Never throws to its caller in practice (callers wrap with
 * `void ....catch()`), matching the Task D/H error-isolation convention:
 * real user data first, plan bookkeeping is fire-and-forget.
 */
export async function markPlanItemsDoneForSession(
  db: DrizzleClient,
  signal: SessionCompletionSignal,
  now: number = Date.now(),
): Promise<void> {
  const openItems = await openItemsForToday(db, now)
  for (const item of openItems) {
    if (itemMatchesSession({ kind: item.kind as StudyPlanItemKind, refId: item.refId }, signal)) {
      await db.update(studyPlanItems).set({ completedAt: now }).where(eq(studyPlanItems.id, item.id))
    }
  }
  if (openItems.length > 0) {
    scheduleWebPersist()
    schedulePushUserData(db)
  }
}

/**
 * markPlanItemsDoneForSrsReview — same convention as
 * markPlanItemsDoneForSession, called from hooks/useRecordSrs.ts after its
 * flashcard_srs upserts are committed.
 */
export async function markPlanItemsDoneForSrsReview(
  db: DrizzleClient,
  reviewCount: number,
  now: number = Date.now(),
): Promise<void> {
  if (reviewCount === 0) return
  const openItems = await openItemsForToday(db, now)
  for (const item of openItems) {
    if (itemMatchesSrsReview({ kind: item.kind as StudyPlanItemKind, refId: item.refId }, reviewCount)) {
      await db.update(studyPlanItems).set({ completedAt: now }).where(eq(studyPlanItems.id, item.id))
    }
  }
  if (openItems.length > 0) {
    scheduleWebPersist()
    schedulePushUserData(db)
  }
}
