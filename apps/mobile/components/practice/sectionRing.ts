import type { SubtestRow } from '../../utils/subtestBreakdown'

export interface RingArc {
  /** Where the arc starts, clockwise from the top, in degrees. */
  startDeg: number
  /** The section's share of the ring, as a stroke length. */
  length: number
  /** The part of it answered correctly. */
  filled: number
}

/**
 * The score ring's arcs: one per section, as long as its share of the questions,
 * filled as far as it was answered correctly. One section is the whole ring.
 */
export function ringArcs(rows: readonly Pick<SubtestRow, 'correct' | 'total'>[], circumference: number, gap: number): RingArc[] {
  const sections = rows.filter(r => r.total > 0)
  const all = sections.reduce((n, r) => n + r.total, 0)
  const between = sections.length > 1 ? gap : 0
  const usable = circumference - between * sections.length
  let start = between / 2
  return sections.map(r => {
    const length = usable * (r.total / all)
    const arc = { startDeg: (start / circumference) * 360, length, filled: length * (r.correct / r.total) }
    start += length + between
    return arc
  })
}
