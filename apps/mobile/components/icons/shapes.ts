/**
 * Geometry for the icon set, on a 24 grid. Everything rounds its corners the
 * same way, so a sheet, a book and a key look like one family.
 */
export type Point = readonly [number, number]

const n = (v: number) => String(Math.round(v * 100) / 100)

export const rect = (x: number, y: number, w: number, h: number, r = 2) =>
  `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(r)}v${n(h - 2 * r)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(r)}` +
  `h${n(2 * r - w)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(-r)}v${n(2 * r - h)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(-r)}z`

export const disc = (cx: number, cy: number, r: number) =>
  `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`

/** A closed polygon with every corner rounded by `r` (one radius, or one per corner). */
export function poly(points: readonly Point[], r: number | readonly number[] = 2): string {
  const parts = points.map((p, i) => {
    const a = points[(i + points.length - 1) % points.length]!
    const b = points[(i + 1) % points.length]!
    const want = typeof r === 'number' ? r : r[i]!
    const towards = (q: Point): Point => {
      const len = Math.hypot(q[0] - p[0], q[1] - p[1])
      const k = Math.min(want, len / 2) / len
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]
    }
    const [from, to] = [towards(a), towards(b)]
    return `${i ? 'L' : 'M'}${n(from[0])} ${n(from[1])}Q${n(p[0])} ${n(p[1])} ${n(to[0])} ${n(to[1])}`
  })
  return `${parts.join('')}z`
}

/** Points drawn about 0,0, turned by `deg` and set down at `at`. */
export function turned(points: readonly Point[], deg: number, at: Point): Point[] {
  const a = (deg * Math.PI) / 180
  return points.map(([x, y]) => [
    at[0] + x * Math.cos(a) - y * Math.sin(a),
    at[1] + x * Math.sin(a) + y * Math.cos(a),
  ])
}

/** A box centred on 0,0. */
export const box = (w: number, h: number): Point[] => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]

/** The logo's diamond: a square laid on the emblem's one slope, 22.6 degrees. */
const SLOPE = 5 / 12
export const diamond = (cx: number, cy: number, half: number, r = 0.8) =>
  poly([[cx, cy - half * SLOPE], [cx + half, cy], [cx, cy + half * SLOPE], [cx - half, cy]], r)
