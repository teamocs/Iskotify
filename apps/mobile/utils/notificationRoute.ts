const COUNTDOWN = /^(?:exam|deadline)-[137]d-(.+)$/
const NOTE = /^note-reminder-(.+)$/

/**
 * Where a tapped reminder opens, from its id (services/notifications.ts), so
 * one scheduled by an older version works too. Daily practice opens the due
 * cards when there are any, and Today when there are none.
 */
export function notificationRoute(identifier: string, dueCount: number): string | null {
  if (identifier === 'daily-practice') return dueCount > 0 ? '/practice/due' : '/(tabs)'
  if (identifier === 'weekly-weak-areas') return '/(tabs)/progress'
  const slug = COUNTDOWN.exec(identifier)?.[1]
  if (slug) return `/listings/${slug}`
  const note = NOTE.exec(identifier)?.[1]
  return note ? `/notes/${note}` : null
}
