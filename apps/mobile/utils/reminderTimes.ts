import { localDayIndex } from './localDay'

export type ReminderSlot = 'morning' | 'noon' | 'evening' | 'hour'
const SLOTS: { value: ReminderSlot; label: string; hour: number }[] = [
  { value: 'morning', label: 'Morning', hour: 8 },
  { value: 'noon', label: 'Noon', hour: 12 },
  { value: 'evening', label: 'Evening', hour: 18 },
]
const HOUR = 3_600_000

export interface ReminderTime { value: ReminderSlot; label: string; at: number }

/** The times still ahead on that day. Later today, "In 1 hour" fills in for the ones that have gone. */
export function reminderTimes(dayStartMs: number, now: number): ReminderTime[] {
  const d = new Date(dayStartMs)
  const ahead: ReminderTime[] = SLOTS
    .map(s => ({ value: s.value, label: s.label, at: new Date(d.getFullYear(), d.getMonth(), d.getDate(), s.hour).getTime() }))
    .filter(s => s.at > now)
  const day = localDayIndex(dayStartMs)
  if (ahead.length < SLOTS.length && localDayIndex(now) === day && localDayIndex(now + HOUR) === day) {
    ahead.unshift({ value: 'hour', label: 'In 1 hour', at: now + HOUR })
  }
  return ahead
}
