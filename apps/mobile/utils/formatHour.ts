/** A whole hour of the day, 0-23, as "9:00 AM". */
export function formatHour(hour: number): string {
  return `${hour % 12 === 0 ? 12 : hour % 12}:00 ${hour < 12 ? 'AM' : 'PM'}`
}
