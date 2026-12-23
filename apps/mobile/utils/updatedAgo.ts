const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** "Updated 2 min ago", from when the device last updated. A clock set back reads as just now. */
export function updatedAgo(at: number, now: number): string {
  const ago = Math.max(0, now - at)
  if (ago < MINUTE) return 'Updated just now'
  if (ago < HOUR) return `Updated ${Math.floor(ago / MINUTE)} min ago`
  if (ago < DAY) return `Updated ${Math.floor(ago / HOUR)} hr ago`
  const days = Math.floor(ago / DAY)
  return `Updated ${days} day${days === 1 ? '' : 's'} ago`
}
