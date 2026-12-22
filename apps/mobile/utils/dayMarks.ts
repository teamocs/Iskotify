import type { Theme } from '../theme/tokens'

/** What can fall on a calendar day. The week strip and the month sheet mark, name and explain them the same way. */
export interface DayMarks {
  exam: boolean
  reminder: boolean
  practice: boolean
}

export const DAY_MARK_KINDS: { key: keyof DayMarks; label: string; spoken: string; color: keyof Theme }[] = [
  { key: 'exam', label: 'Exam or deadline', spoken: 'exam or deadline', color: 'accentText' },
  { key: 'reminder', label: 'Reminder', spoken: 'reminder', color: 'warning' },
  { key: 'practice', label: 'Practised', spoken: 'practised', color: 'success' },
]

const DAY = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

/** "Saturday, December 12, today, exam or deadline, reminder". `date` is local. */
export function dayLabel(date: Date, isToday: boolean, marks: DayMarks): string {
  return [DAY.format(date), isToday ? 'today' : null, ...DAY_MARK_KINDS.filter(k => marks[k.key]).map(k => k.spoken)]
    .filter(Boolean).join(', ')
}
