import type { AppIconName } from './names'
import { box, diamond, disc, poly, rect, turned, type Point } from './shapes'

/**
 * The drawings: a 24 grid with a 2-unit margin, seen from the front, two to
 * four layers each. A layer is what moves as one piece, about its own pivot.
 *
 * Tones, not colours, because an icon gets one colour and must read on white,
 * on maroon and in grey (see paint.ts for the strengths):
 *   back   the solid piece behind
 *   front  the pane in front; it clears what is under it
 *   face   a pane that something drawn in `ink` sits on (a dial, a page)
 *   ink    full strength at every size
 *   cut    a hole through everything under it
 */
export type Tone = 'back' | 'front' | 'face' | 'ink' | 'cut'

export interface Shape {
  tone: Tone
  d: string
  /** Stroke width; a filled shape when left out. */
  w?: number
  /** Ink that keeps a thin gap around itself, like a pane does. */
  gap?: boolean
}

/** Where a layer is pushed to before it springs home. Never scaleX/scaleY together with rotate. */
export interface Pose {
  x?: number
  y?: number
  rotate?: number
  /** A turn about the upright axis, for covers and pages. */
  flip?: number
  scale?: number
  scaleX?: number
  scaleY?: number
  opacity?: number
}

export interface Layer {
  /** The pivot, on the grid. */
  at: Point
  art: readonly Shape[]
  pose?: Pose
  /** `swing` hangs and dies down, `body` is the main mass, `part` a small quick piece. */
  spring?: 'swing' | 'body' | 'part'
  /** A single turn in degrees that ends where the drawing looks the same. */
  turn?: number
  /** How many staggers this layer waits. */
  wait?: number
}

const tone = (t: Tone) => (d: string, extra?: Omit<Shape, 'tone' | 'd'>): Shape => ({ tone: t, d, ...extra })
const back = tone('back')
const front = tone('front')
const face = tone('face')
const ink = tone('ink')
const cut = tone('cut')

/** The set's one stroke width. */
const LINE = 1.75
const line = { w: LINE }
const tilted = (w: number, h: number, deg: number, at: Point, r = 2) => poly(turned(box(w, h), deg, at), r)
const ring = (cx: number, cy: number, r: number) => ink(disc(cx, cy, r), { w: 2 })

const PENCIL = turned([[-2.6, -8.2], [2.6, -8.2], [2.6, 5], [0, 9.6], [-2.6, 5]], 45, [13.8, 9.9])
const TIP = turned([[-2.6, -4.6], [2.6, -4.6]], 45, [13.8, 9.9])
const STAR: Point[] = Array.from({ length: 10 }, (_, i) => {
  const [r, a] = [i % 2 ? 1.6 : 3.4, (i * Math.PI) / 5]
  return [12 + r * Math.sin(a), 8.2 - r * Math.cos(a)]
})
const CLOUD =
  'M7 19.5a4.75 4.75 0 0 1-.7-9.45A6.4 6.4 0 0 1 18.6 9.6A5 5 0 0 1 17.6 19.5z'

export const ARTWORK: Record<AppIconName, readonly Layer[]> = {
  // The roof lifts and settles.
  today: [
    { at: [12, 21], art: [front(poly([[12, 5.6], [19.4, 11.8], [19.4, 21.8], [4.6, 21.8], [4.6, 11.8]], [1, 1, 2.5, 2.5, 1])), cut(rect(9.8, 14.6, 4.4, 8, 1.4))] },
    { at: [12, 11], pose: { y: -2 }, spring: 'body', art: [ink('M3.4 11.2L10.9 4.6a1.7 1.7 0 0 1 2.2 0L20.6 11.2', { w: 2.8, gap: true })] },
  ],
  // The pencil scribbles on the page.
  practice: [
    { at: [10, 13], art: [back(rect(2, 5, 15.5, 17, 3)), cut('M9.6 18.4h4', line)] },
    {
      at: [7, 17], pose: { x: 1.6, y: -1.2, rotate: 9 }, spring: 'part',
      art: [front(poly(PENCIL, [1.2, 1.2, 0.6, 0.6, 0.6])), cut(`M${TIP[0]!.join(' ')}L${TIP[1]!.join(' ')}`, { w: 1 })],
    },
  ],
  // A compass whose needle is the logo's diamond.
  explore: [
    { at: [12, 12], art: [face(disc(12, 12, 9)), ring(12, 12, 9)] },
    { at: [12, 12], pose: { rotate: 38 }, spring: 'swing', art: [ink(poly(turned([[0, -6], [2.5, 0], [0, 6], [-2.5, 0]], 38, [12, 12]), 0.6)), cut(disc(12, 12, 0.9))] },
  ],
  progress: [
    { at: [5, 21], pose: { y: -1.4 }, spring: 'body', art: [back(rect(2, 14, 5.8, 8))] },
    { at: [12, 21], pose: { y: -2 }, spring: 'body', wait: 1, art: [back(rect(8.8, 8.5, 6.8, 13.5))] },
    { at: [19, 21], pose: { y: -2.6 }, spring: 'body', wait: 2, art: [front(rect(14.2, 2, 7.8, 20))] },
  ],
  search: [
    {
      at: [21, 21], pose: { rotate: -13 }, spring: 'swing',
      art: [back(tilted(4, 9, -45, [17.6, 17.6], 1.9)), face(disc(10, 10, 7)), ink(disc(10, 10, 7), { w: 2, gap: true })],
    },
    { at: [10, 10], pose: { rotate: 40 }, spring: 'swing', wait: 1, art: [ink('M6.6 9.6a3.6 3.6 0 0 1 3-3', { w: 1.5 })] },
  ],
  // Dome, lip and clapper, as in the logo. The clapper lags.
  bell: [
    { at: [12, 4], pose: { rotate: 9 }, spring: 'swing', wait: 1, art: [back(disc(12, 19.2, 2.8))] },
    {
      at: [12, 3], pose: { rotate: 14 }, spring: 'swing',
      art: [
        ink(rect(10.5, 2, 3, 4, 1.4)),
        front('M12 3.8C8 3.8 5.6 6.6 5.6 10.3c0 2.4-.3 3.7-1 5.3h14.8c-.7-1.6-1-2.9-1-5.3 0-3.7-2.4-6.5-6.4-6.5z'),
        ink(rect(2.6, 14.8, 18.8, 3.8, 1.8), { gap: true }),
      ],
    },
  ],
  sprint: [
    { at: [12, 4], pose: { y: 1.4 }, spring: 'part', art: [back(rect(9.2, 2, 5.6, 4.4, 1.2)), back(tilted(3, 4, 45, [19.4, 6.2], 1))] },
    { at: [12, 13.4], art: [face(disc(12, 13.4, 7.6)), ink(disc(12, 13.4, 7.6), { w: 2, gap: true })] },
    { at: [12, 13.4], turn: 360, art: [ink('M12 13.4V9', { w: 2 }), ink(disc(12, 13.4, 1.4))] },
  ],
  // The bar goes up, the plates follow.
  drill: [
    { at: [12, 12], pose: { y: -3 }, spring: 'body', art: [back(`${rect(9, 10.4, 6, 3.2, 0.6)}${rect(2, 7.8, 4.5, 8.4, 1.6)}${rect(17.5, 7.8, 4.5, 8.4, 1.6)}`)] },
    { at: [7, 12], pose: { y: -2.4 }, spring: 'body', wait: 1, art: [front(rect(4.6, 4.5, 5, 15))] },
    { at: [17, 12], pose: { y: -2.4 }, spring: 'body', wait: 1, art: [front(rect(14.4, 4.5, 5, 15))] },
  ],
  // An eraser part way along a line.
  mistakes: [
    { at: [12, 21], art: [back(rect(12.4, 19.4, 9.6, 2.4, 1.2))] },
    {
      at: [9, 19], pose: { x: 2.4, rotate: 7 }, spring: 'part',
      art: [
        ink(tilted(10, 5.2, 45, [7.4, 16.2], 1.8)),
        front(tilted(10, 11.4, 45, [13.5, 10.1], 2)),
      ],
    },
  ],
  // The flag waves, its far fold a beat behind.
  diagnostic: [
    { at: [4, 12], pose: { rotate: -7 }, spring: 'swing', wait: 1, art: [back('M9 7.4c2.2-1.2 4.2-1.2 6.2 0 1.7 1 3.5 1.2 5.4.5.9-.3 1.7.6 1.2 1.4L20 12.6l1.8 3.3c.4.7.1 1.5-.7 1.8-2.2.7-4.2.4-5.9-.6-2-1.2-4-1.2-6.2 0z')] },
    { at: [4, 12], pose: { rotate: 6 }, spring: 'swing', art: [front('M4 4.2c2.4-1.3 4.7-1.3 6.9 0 1.9 1.1 3.8 1.2 5.7.4.7-.3 1.4.2 1.4.9v7.6c0 .5-.3 1-.8 1.2-2.2.9-4.3.8-6.3-.4-2.2-1.3-4.5-1.3-6.9 0z')] },
    { at: [4, 21], art: [ink(rect(2.4, 2, 2.6, 20, 1.3), { gap: true })] },
  ],
  // An answer sheet with one bubble shaded.
  mock: [
    { at: [14, 11], art: [back(rect(7.5, 2, 14, 17, 3))] },
    {
      at: [10, 13], pose: { x: -0.8, y: 1.4 }, spring: 'body',
      art: [
        front(rect(2.5, 5, 14.5, 17, 3)),
        cut(`${disc(6.2, 9.4, 1.25)}${disc(6.2, 13.5, 1.25)}${disc(6.2, 17.6, 1.25)}`),
        cut('M9.9 9.4h3.6M9.9 13.5h3.6M9.9 17.6h3.6', line),
      ],
    },
  ],
  // The cover opens on its spine.
  book: [
    { at: [12, 12], art: [back(rect(6, 2, 15.5, 17.5, 2.5))] },
    {
      at: [3, 13], pose: { flip: -34 }, spring: 'body',
      art: [front(rect(2.5, 4.5, 15.5, 17.5, 2.5)), cut('M6 5v16.5', { w: 1.2 }), cut(diamond(11.9, 12.2, 4))],
    },
  ],
  subjects: [
    { at: [4, 21], pose: { y: -1.2 }, spring: 'part', wait: 1, art: [front(rect(2, 3, 5.6, 19)), cut('M3.6 7.4h2.4', { w: 1.5 })] },
    { at: [10, 21], pose: { y: -2 }, spring: 'part', art: [ink(rect(8.3, 6, 5, 16))] },
    { at: [21, 21], pose: { rotate: 9 }, spring: 'swing', art: [back(tilted(5.2, 17, -14, [17.7, 13.2], 2))] },
  ],
  flashcards: [
    { at: [8, 22], pose: { rotate: 9 }, spring: 'body', wait: 1, art: [back(tilted(11.5, 15.5, 17, [14.6, 11.3], 2.5))] },
    {
      at: [8, 22], pose: { rotate: -7 }, spring: 'body',
      art: [front(tilted(12, 16, -6, [9, 13], 2.5)), cut('M6.6 11.3a2.3 2.3 0 1 1 3.5 1.8c-.8.5-1.1.9-1.1 1.7', line), cut(disc(9.3, 17.6, 1.05))],
    },
  ],
  calendar: [
    { at: [12, 4], art: [back(rect(2.5, 3.8, 19, 11, 3)), ink(`${rect(6.2, 2, 2.4, 4.6, 1.2)}${rect(15.4, 2, 2.4, 4.6, 1.2)}`, { gap: true })] },
    {
      at: [12, 8], pose: { y: 1.6 }, spring: 'body',
      art: [
        front(rect(2.5, 9, 19, 13, 3)),
        cut(`${disc(7.2, 13.4, 1.2)}${disc(12, 13.4, 1.2)}${disc(16.8, 13.4, 1.2)}${disc(7.2, 17.6, 1.2)}${disc(12, 17.6, 1.2)}`),
      ],
    },
  ],
  // The logo's cap. The tassel swings from the corner of the board.
  school: [
    { at: [12, 12], art: [back('M6 10v6.6c0 1 .5 1.7 1.4 2.1 2.9 1.5 6.3 1.5 9.2 0 .9-.4 1.4-1.1 1.4-2.1V10z')] },
    { at: [12, 9], pose: { y: -1.6 }, spring: 'body', art: [front(diamond(12, 8.6, 10.4, 1.6))] },
    { at: [20, 9], pose: { rotate: 26 }, spring: 'swing', wait: 1, art: [ink('M20.6 9.6v5', { w: 1.5 }), ink(poly([[19.7, 14], [21.5, 14], [22.2, 18.5], [19, 18.5]], 0.7))] },
  ],
  // The seal comes down on the certificate.
  scholarship: [
    { at: [12, 10], art: [back(rect(2, 3, 20, 14.5, 3)), cut('M6 7.6h9M6 11.4h4.5', line)] },
    {
      at: [16, 14], pose: { y: -3 }, spring: 'body',
      art: [ink(poly([[13.2, 16], [18.8, 16], [18.8, 22.2], [16, 20.6], [13.2, 22.2]], 0.7), { gap: true }), front(disc(16, 14, 4.8)), cut(disc(16, 14, 1.7))],
    },
  ],
  globe: [
    { at: [12, 21], art: [back('M17.7 3.6a9.4 9.4 0 0 1-12.9 13.3', { w: 2 }), back(`${rect(10.8, 18, 2.4, 3, 0.5)}${rect(7, 20, 10, 2, 1)}`)] },
    {
      at: [10, 10], pose: { rotate: 24 }, spring: 'swing',
      art: [front(disc(10.2, 9.8, 7.4)), cut('M10.2 2.4c-4 4.4-4 10.4 0 14.8M10.2 2.4c4 4.4 4 10.4 0 14.8M2.8 9.8h14.8', { w: 1.2 })],
    },
  ],
  // It kicks back and the sound follows.
  news: [
    { at: [6, 14], pose: { rotate: -9 }, spring: 'body', art: [back(`${rect(2, 8.5, 7, 7, 2)}${poly([[3.8, 13], [7.8, 13], [9.2, 21.8], [5.2, 21.8]], 1.2)}`)] },
    { at: [6, 12], pose: { rotate: -9, x: -1 }, spring: 'body', art: [front(poly([[7, 8.3], [17, 2.6], [17, 21.4], [7, 15.7]], [1, 2, 2, 1]))] },
    { at: [15, 12], pose: { x: -2, opacity: 0 }, spring: 'part', wait: 2, art: [ink('M19.9 8.7a5 5 0 0 1 0 6.6', { w: 2 })] },
  ],
  calculator: [
    { at: [12, 12], art: [back(rect(6.5, 2, 14, 17.5, 3)), face(rect(3.5, 4, 14.5, 18, 3)), ink(rect(6.2, 6.8, 9.1, 3.6, 1))] },
    { at: [7, 16], pose: { y: 1, scale: 0.9 }, spring: 'part', art: [ink(`${disc(7.3, 14, 1.2)}${disc(7.3, 18, 1.2)}`)] },
    { at: [11, 16], pose: { y: 1, scale: 0.9 }, spring: 'part', wait: 1, art: [ink(`${disc(10.75, 14, 1.2)}${disc(10.75, 18, 1.2)}`)] },
    { at: [14, 16], pose: { y: 1, scale: 0.9 }, spring: 'part', wait: 2, art: [ink(rect(13, 12.8, 2.4, 6.4, 1.2))] },
  ],
  notebook: [
    { at: [12, 12], art: [back(rect(7, 2, 14.5, 17.5, 2.5))] },
    { at: [4, 13], pose: { flip: -26 }, spring: 'body', art: [front(rect(4, 4.5, 14.5, 17.5, 2.5)), cut('M9.8 9.6h5M9.8 13.2h3', line)] },
    { at: [4, 13], pose: { x: -1 }, spring: 'part', wait: 1, art: [ink('M2.9 8.8h3.2M2.9 13.25h3.2M2.9 17.7h3.2', { w: 1.75, gap: true })] },
  ],
  requirements: [
    { at: [12, 4], art: [back(rect(3.5, 3.5, 17, 18.5, 3))] },
    { at: [12, 5], pose: { y: 1.8 }, spring: 'body', art: [front(rect(6, 6.5, 12, 13, 1.5)), cut('M8.9 13.3l2.3 2.3 4.1-4.6', { w: 2 })] },
    { at: [12, 4], pose: { y: -1.4 }, spring: 'part', art: [ink(rect(8, 2, 8, 4.6, 1.5), { gap: true })] },
  ],
  // It is lifted and set down.
  crown: [
    { at: [12, 20], pose: { y: -2 }, spring: 'body', art: [back(poly([[5.5, 15], [6.8, 5.6], [11, 11], [13, 11], [17.2, 5.6], [18.5, 15]], [1, 1.5, 1, 1, 1.5, 1]))] },
    {
      at: [12, 20], pose: { y: -2.8 }, spring: 'body',
      art: [front(poly([[2, 7.5], [7.5, 12], [12, 3.5], [16.5, 12], [22, 7.5], [19.6, 18], [4.4, 18]], [1.5, 0.5, 1.5, 0.5, 1.5, 1, 1])), cut(diamond(12, 14.2, 2.6, 0.5))],
    },
    { at: [12, 21], art: [ink(rect(4, 19, 16, 3, 1.5), { gap: true })] },
  ],
  trophy: [
    {
      at: [12, 14], pose: { y: -3 }, spring: 'body',
      art: [
        back('M6.5 5H3.2c0 4 1.5 6.3 4.3 7M17.5 5h3.3c0 4-1.5 6.3-4.3 7', { w: 2 }),
        back(rect(10.7, 14.5, 2.6, 5, 0.5)),
        front('M6 3.5C6 2.7 6.7 2 7.5 2h9c.8 0 1.5.7 1.5 1.5V9c0 3.6-2.5 6.4-6 6.4S6 12.6 6 9z'),
        cut(poly(STAR, 0.3)),
      ],
    },
    { at: [12, 21], pose: { scaleX: 1.08, scaleY: 0.92 }, spring: 'body', wait: 1, art: [ink(rect(6.5, 18.6, 11, 3.4, 1.5), { gap: true })] },
  ],
  success: [
    { at: [13, 11], pose: { x: 1, y: -1 }, spring: 'body', wait: 1, art: [back(disc(14, 10, 8))] },
    { at: [10, 14], pose: { scale: 0.9 }, spring: 'body', art: [front(disc(10.5, 13.5, 8.5)), cut('M6.7 13.8l2.8 2.8 5-5.6', { w: 2.2 })] },
  ],
  sync: [
    { at: [12, 12], art: [face(CLOUD), ink(CLOUD, { w: 2 })] },
    { at: [12, 13], turn: 360, art: [ink('M14.8 11.7a3.1 3.1 0 1 0 .2 2.4', { w: 1.7 }), ink(poly([[16.2, 9.2], [16.2, 12.9], [12.5, 12.9]], 0.5))] },
  ],
  // A flicker: the inner flame leans the other way.
  streak: [
    { at: [12, 21], pose: { rotate: 6, scale: 1.05 }, spring: 'swing', art: [back('M12.8 2.3c.5 3.5 6.9 6 6.9 12.4 0 4.3-3.4 7.3-7.7 7.3s-7.7-3-7.7-7.3c0-3 1.5-5.2 3-6.7.6-.6 1.5-.2 1.6.6.1.9.5 1.6 1.2 2 .9-2.7.1-5.6 1.2-8.1.4-.8 1.4-.9 1.5-.2z')] },
    { at: [12, 21], pose: { rotate: -4 }, spring: 'swing', wait: 1, art: [front('M12.4 11.3c.4 2 3.4 3 3.4 6 0 2.2-1.7 3.7-3.8 3.7s-3.8-1.5-3.8-3.7c0-2.7 2.6-3.4 2.9-6 .1-.8 1.1-.8 1.3 0z')] },
  ],
  // The arrow lands.
  target: [
    { at: [11, 13], pose: { scale: 0.95 }, spring: 'body', wait: 1, art: [back(disc(11, 13, 9)), front(disc(11, 13, 5.6))] },
    { at: [11, 13], pose: { x: 2, y: -2 }, spring: 'part', art: [ink('M11 13l6.5-6.5', { w: 2, gap: true }), ink(poly([[16, 8], [16.2, 4.8], [19, 2], [19.5, 4.5], [22, 5], [19.2, 7.8]], 0.6), { gap: true })] },
  ],
  math: [
    { at: [12, 21], pose: { y: 1 }, spring: 'part', art: [back(rect(2, 17, 20, 5, 1.5)), cut('M6 17v2.2M10 17v2.2M14 17v2.2M18 17v2.2', { w: 1.3 })] },
    { at: [4, 17], pose: { rotate: -8 }, spring: 'body', art: [front(poly([[3, 2], [20, 18], [3, 18]], [2, 2, 2])), cut(poly([[7, 10], [11.5, 14.3], [7, 14.3]], 0.7))] },
  ],
  // The flask is swirled; the liquid lags inside it.
  science: [
    {
      at: [12, 4], pose: { rotate: 10 }, spring: 'swing',
      art: [face('M9 3v5.5L3.5 18.3C2.5 20 3.7 22 5.6 22h12.8c1.9 0 3.1-2 2.1-3.7L15 8.5V3z'), ink(rect(7.3, 2, 9.4, 2.6, 1.3))],
    },
    { at: [12, 4], pose: { rotate: 8 }, spring: 'swing', wait: 1, art: [ink('M6.8 15.2c2.4-1.5 4.4 1.2 10.4 0l1.9 3.5c.5 1-.1 2.1-1.2 2.1H6.1c-1.1 0-1.7-1.1-1.2-2.1z')] },
    { at: [12, 13], pose: { y: -2.5 }, spring: 'part', wait: 2, art: [ink(disc(12.6, 11.6, 1.1))] },
  ],
  language: [
    { at: [21, 15], pose: { rotate: 8 }, spring: 'body', wait: 1, art: [back('M10 2h9a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3v2.6c0 .7-.8 1-1.3.5L14.6 15H10a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z')] },
    {
      at: [4, 20], pose: { rotate: -8 }, spring: 'body',
      art: [front('M5 6.5h9.5a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H9.4l-3.1 3.1c-.5.5-1.3.2-1.3-.5v-2.6a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3z'), cut('M6.9 15.4l2.85-6.2 2.85 6.2M8 13.4h3.5', { w: 1.5 })],
    },
  ],
  // An open book: the right page turns.
  reading: [
    { at: [12, 12], art: [ink('M12 7.5C9.6 5.8 6.4 5 3.5 5 2.7 5 2 5.7 2 6.5v11.2c0 .8.7 1.5 1.5 1.5 2.9 0 6.1.8 8.5 2.3z')] },
    { at: [12, 12], pose: { flip: -52 }, spring: 'body', art: [front('M12 7.5C14.4 5.8 17.6 5 20.5 5c.8 0 1.5.7 1.5 1.5v11.2c0 .8-.7 1.5-1.5 1.5-2.9 0-6.1.8-8.5 2.3z')] },
  ],
  // The last piece clicks in.
  mental: [
    { at: [12, 12], art: [back('M12.5 5h2.3a2.5 2.5 0 1 1 4.4 0h.3A2.5 2.5 0 0 1 22 7.5v7a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 10 14.5v-7A2.5 2.5 0 0 1 12.5 5z')] },
    {
      at: [9, 15], pose: { x: -2, y: 2 }, spring: 'part',
      art: [front('M4.5 8H6.3a2.7 2.7 0 1 1 5.2 0h2c1.4 0 2.5 1.1 2.5 2.5v2a2.7 2.7 0 1 1 0 5.2v1.8c0 1.4-1.1 2.5-2.5 2.5h-9A2.5 2.5 0 0 1 2 19.5v-9A2.5 2.5 0 0 1 4.5 8z')],
    },
  ],
  general: [
    { at: [12, 20], art: [back(rect(8.5, 16, 7, 6, 2)), cut('M8 19.9h8', { w: 0.9 })] },
    { at: [12, 17], pose: { scale: 1.08 }, spring: 'body', art: [front('M12 2a7.5 7.5 0 0 0-4.6 13.4c.7.6 1.1 1.2 1.3 2.1h6.6c.2-.9.6-1.5 1.3-2.1A7.5 7.5 0 0 0 12 2z'), cut('M9 9.5a3 3 0 0 1 3-3', line)] },
  ],
}
