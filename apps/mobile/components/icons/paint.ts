import { ARTWORK, type Layer, type Shape, type Tone } from './artwork'
import type { AppIconName } from './names'

/** From this size an icon is drawn in depth; under it, flat two-tone. */
export const DEPTH_FROM = 24

/** Strength of each tone, as opacity of the icon's one colour. */
const FLAT: Record<Exclude<Tone, 'cut'>, number> = { back: 0.35, front: 1, face: 0.3, ink: 1 }
const DEEP: Record<Exclude<Tone, 'cut'>, number> = { back: 1, front: 0.66, face: 0.36, ink: 1 }
/** What is left of a piece seen through the pane in front of it (depth only). */
const SEEN_THROUGH = 0.3
/** The gap a pane keeps from what is under it, at small sizes, and ink always. */
const GAP = 1

export interface Hole {
  d: string
  /** Stroke of the hole: the shape's own, or the gap around it. */
  w: number
  filled: boolean
  /** 0 clears what is under it; more lets that much of it show. */
  keep: number
}

/** Shapes of one layer that the same later shapes cut into. */
export interface Paint {
  shapes: { d: string; w?: number; opacity: number; pane: boolean; lit: boolean }[]
  holes: Hole[]
}

function holeFor(s: Shape, deep: boolean): Hole | null {
  if (s.tone === 'cut') return { d: s.d, w: s.w ?? 0, filled: s.w === undefined, keep: 0 }
  if (s.tone === 'ink') return s.gap ? { d: s.d, w: (s.w ?? 0) + GAP * 2, filled: s.w === undefined, keep: 0 } : null
  if (s.tone === 'back') return null
  return { d: s.d, w: deep ? 0 : GAP * 2, filled: true, keep: deep && s.tone === 'front' ? SEEN_THROUGH : 0 }
}

/**
 * Turns an icon's tones into opacities and holes, one list per layer. Pure
 * data, so the still drawing and the moving layers are the same drawing.
 * `apart` is for layers that move: a hole then stays with its own layer, or its
 * ghost would trail across the piece behind.
 */
export function paintIcon(name: AppIconName, deep: boolean, apart = false): Paint[][] {
  const key = `${name}:${deep}:${apart}`
  let art = painted.get(key)
  if (!art) painted.set(key, art = mix(name, deep, apart))
  return art
}

/** Worked out once per icon and style, however many are on screen. */
const painted = new Map<string, Paint[][]>()

function mix(name: AppIconName, deep: boolean, apart: boolean): Paint[][] {
  const layers: readonly Layer[] = ARTWORK[name]
  const all = layers.flatMap((l, layer) => l.art.map(shape => ({ layer, shape })))
  return layers.map((_, layer) => {
    const out: Paint[] = []
    let last = ''
    all.forEach(({ layer: l, shape }, i) => {
      if (l !== layer || shape.tone === 'cut') return
      const holes = all.slice(i + 1)
        .filter(a => !(apart && a.shape.tone === 'cut' && a.layer !== layer))
        .map(a => holeFor(a.shape, deep)).filter(h => h !== null)
      const key = holes.map(h => h.d + h.w).join()
      const pane = deep && (shape.tone === 'front' || shape.tone === 'face')
      const paint = {
        d: shape.d, w: shape.w, pane,
        opacity: (deep ? DEEP : FLAT)[shape.tone],
        lit: deep && shape.w === undefined,
      }
      if (out.length && key === last) out[out.length - 1]!.shapes.push(paint)
      else out.push({ shapes: [paint], holes })
      last = key
    })
    return out
  })
}
