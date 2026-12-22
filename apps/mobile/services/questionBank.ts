import { count, eq } from 'drizzle-orm'
import type { DrizzleClient } from '../db/client'
import { flashcards, upcatQuestions, userSettings } from '../db/schema'

export interface QuestionBank {
  /** Published questions and cards on this device. */
  size: number
  /** When the last whole sync finished here, 0 for never. Until one has, "none" means "not yet". */
  syncedAt: number
}

export async function readQuestionBank(db: DrizzleClient): Promise<QuestionBank> {
  const [questions, cards, settings] = await Promise.all([
    db.select({ n: count() }).from(upcatQuestions).where(eq(upcatQuestions.status, 'published')),
    db.select({ n: count() }).from(flashcards).where(eq(flashcards.status, 'published')),
    db.select({ at: userSettings.lastSyncedAt }).from(userSettings).where(eq(userSettings.id, 1)).limit(1),
  ])
  return { size: (questions[0]?.n ?? 0) + (cards[0]?.n ?? 0), syncedAt: settings[0]?.at ?? 0 }
}
