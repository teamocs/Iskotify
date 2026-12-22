import { and, eq, gt } from 'drizzle-orm'
import type { DrizzleClient } from '../db/client'
import { notes } from '../db/schema'
import { replaceNoteReminders } from './notifications'

/**
 * Make the scheduled note reminders match the notes: archived, trashed and
 * deleted notes fall silent, restored ones ring again. Call it after any of
 * those changes and at launch. Never throws: a note change must not fail
 * because of its reminder.
 */
export async function syncNoteReminders(db: DrizzleClient): Promise<void> {
  try {
    const rows = await db
      .select({ id: notes.id, title: notes.title, reminderAt: notes.reminderAt })
      .from(notes)
      .where(and(eq(notes.isArchived, false), eq(notes.isTrashed, false), gt(notes.reminderAt, Date.now())))
    await replaceNoteReminders(rows)
  } catch (e) {
    console.warn('[notes] could not refresh the note reminders:', e)
  }
}
