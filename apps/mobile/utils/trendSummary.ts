import type { TrendPoint } from '../services/analyticsAggregates'

export function formatWeek(ts: number): string {
  return new Date(ts).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
}

type KnownPoint = TrendPoint & { accuracy: number }

function knownPoints(points: TrendPoint[]): KnownPoint[] {
  return points.filter((p): p is KnownPoint => p.accuracy !== null)
}

/** The trend in words: "50% to 70%, Aug 1 to Aug 8". */
export function trendSummary(points: TrendPoint[]): string {
  const known = knownPoints(points)
  const first = known[0]
  const last = known[known.length - 1]
  if (!first || !last) return 'No activity yet'
  if (first === last) return `${last.accuracy}% in the week of ${formatWeek(last.weekStart)}`
  return `${first.accuracy}% to ${last.accuracy}%, ${formatWeek(first.weekStart)} to ${formatWeek(last.weekStart)}`
}

/** "Weekly accuracy trend, latest 70%, 2 of 8 weeks with practice": the chart as one phrase. */
export function trendChartLabel(points: TrendPoint[]): string {
  const known = knownPoints(points)
  return `Weekly accuracy trend, latest ${known[known.length - 1]?.accuracy ?? 0}%, ${known.length} of ${points.length} weeks with practice`
}
