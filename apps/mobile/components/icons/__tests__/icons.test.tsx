/** Iskotify's own icons: every name draws, and one plays once and stands still again. */
import React from 'react'
import { act, render, screen } from '@testing-library/react-native'
import * as Reanimated from 'react-native-reanimated'
import { motion } from '../../../theme/tokens'
import { AppIcon } from '../AppIcon'
import { ARTWORK } from '../artwork'
import { Glyph } from '../Glyph'
import { ICON_NAMES } from '../names'
import { DEPTH_FROM, paintIcon } from '../paint'
import { originOf } from '../PlayingIcon'
import { usePlayOnPress, usePlayWhen } from '../usePlay'

let mockReduceMotion = false
jest.mock('../../../hooks/usePlatformCapabilities', () => ({
  usePlatformCapabilities: () => ({ liquidGlass: false, blurTier: 'opaque', reduceTransparency: false, reduceMotion: mockReduceMotion }),
}))

// The library's mock finishes a spring the moment it starts. Here the test
// says when each layer comes to rest, so the icon can be seen mid-play.
type Rest = ((finished?: boolean) => void) | undefined
let rests: Rest[] = []
let springs: jest.SpyInstance
let timings: jest.SpyInstance

beforeEach(() => {
  mockReduceMotion = false
  rests = []
  springs = jest.spyOn(Reanimated, 'withSpring').mockImplementation(((to: number, _c: unknown, cb: Rest) => { rests.push(cb); return to }) as never)
  timings = jest.spyOn(Reanimated, 'withTiming').mockImplementation(((to: number, _c: unknown, cb: Rest) => { if (cb) rests.push(cb); return to }) as never)
})
afterEach(() => jest.restoreAllMocks())

const settle = () => act(() => { rests.splice(0).forEach(cb => cb?.(true)) })
const moving = () => screen.queryAllByTestId('icon-layer', { includeHiddenElements: true }).length
const plays = () => springs.mock.calls.length + timings.mock.calls.filter(c => c[2]).length
const layersOf = (name: keyof typeof ARTWORK) => ARTWORK[name].filter(l => l.pose || l.turn).length
const drawn = () => screen.UNSAFE_root.findAll((n: any) => n.type === 'RNSVGPath').length
const ids = () => {
  const found: string[] = []
  const walk = (n: any) => {
    if (!n || typeof n === 'string') return
    if (n.props?.name && /^RNSVG(Mask|LinearGradient)$/.test(n.type)) found.push(n.props.name)
    n.children?.forEach(walk)
  }
  ;[screen.toJSON()].flat().forEach(walk)
  return found
}

describe('the drawings', () => {
  it.each(ICON_NAMES)('%s draws at 18 and 24 without moving', (name) => {
    for (const size of [18, 24]) {
      render(<AppIcon name={name} size={size} />)
      expect(drawn()).toBeGreaterThan(1)
      expect(moving()).toBe(0)
    }
    expect(plays()).toBe(0)
  })

  it.each(ICON_NAMES)('%s has two to four layers and at least one that moves', (name) => {
    expect(ARTWORK[name].length).toBeGreaterThanOrEqual(2)
    expect(ARTWORK[name].length).toBeLessThanOrEqual(4)
    expect(layersOf(name)).toBeGreaterThan(0)
  })

  it('every pivot is a whole percent (React Native reads "48.63%" as 63%)', () => {
    for (const name of ICON_NAMES) {
      for (const l of ARTWORK[name]) expect(originOf(l.at)).toMatch(/^\d{1,3}% \d{1,3}%$/)
    }
  })

  it('keeps to the motion budget, and never squashes and turns one view', () => {
    const { travel, squash } = motion.icon
    for (const name of ICON_NAMES) {
      for (const { pose, turn } of ARTWORK[name]) {
        if (turn) expect(turn % 360).toBe(0)
        if (!pose) continue
        expect(Math.hypot(pose.x ?? 0, pose.y ?? 0)).toBeLessThanOrEqual(travel)
        for (const s of [pose.scale, pose.scaleX, pose.scaleY]) expect(Math.abs((s ?? 1) - 1)).toBeLessThanOrEqual(squash + 1e-9)
        if (pose.scaleX || pose.scaleY) expect(pose.rotate ?? pose.flip).toBeUndefined()
        // A cover's turn is a transform of its own: nothing else on that layer.
        if (pose.flip) expect(Object.keys(pose)).toEqual(['flip'])
      }
    }
  })

  it('is flat two-tone when small and in depth from 24 up', () => {
    const tones = (deep: boolean) => paintIcon('bell', deep).flat().flatMap(g => g.shapes)
    expect(DEPTH_FROM).toBe(24)
    expect(tones(false).some(s => s.pane || s.lit)).toBe(false)
    expect(tones(true).some(s => s.pane)).toBe(true)
  })

  it('gives every instance its own gradient and mask ids', () => {
    render(<><AppIcon name="bell" /><AppIcon name="bell" /><AppIcon name="bell" play="mount" /></>)
    const all = ids()
    expect(all.length).toBeGreaterThan(9)
    expect(new Set(all).size).toBe(all.length)
  })

  it('is silent for screen readers, still or playing', () => {
    const { rerender } = render(<AppIcon name="bell" />)
    expect(screen.toJSON()).toMatchObject({ props: { importantForAccessibility: 'no-hide-descendants', accessibilityElementsHidden: true } })
    rerender(<AppIcon name="bell" play="mount" />)
    expect(moving()).toBeGreaterThan(0)
    expect(screen.toJSON()).toMatchObject({ props: { importantForAccessibility: 'no-hide-descendants', accessibilityElementsHidden: true } })
  })
})

describe('playing', () => {
  it.each(ICON_NAMES)('%s plays once and goes back to the plain drawing', (name) => {
    render(<AppIcon name={name} play="mount" />)
    expect(moving()).toBe(layersOf(name))
    expect(plays()).toBe(layersOf(name))
    settle()
    expect(moving()).toBe(0)
    expect(plays()).toBe(layersOf(name))
    // Every spring goes home to 0: the pose it was drawn in.
    expect(springs.mock.calls.every(c => c[0] === 0)).toBe(true)
  })

  it('stays in motion until the last layer has come to rest', () => {
    render(<AppIcon name="bell" play="mount" />)
    act(() => { rests.shift()?.(true) })
    expect(moving()).toBe(layersOf('bell'))
    settle()
    expect(moving()).toBe(0)
  })

  it('mount plays only the first time; a new playKey replays, the same one does not', () => {
    const { rerender } = render(<AppIcon name="bell" play="mount" playKey={0} />)
    settle()
    rerender(<AppIcon name="bell" play="mount" playKey={0} color="red" />)
    expect(moving()).toBe(0)
    rerender(<AppIcon name="bell" play="mount" playKey={1} />)
    expect(moving()).toBe(layersOf('bell'))
    settle()
    expect(moving()).toBe(0)
  })

  it('a playKey does not play on first render', () => {
    render(<AppIcon name="bell" playKey={3} />)
    expect(moving()).toBe(0)
  })

  it('pressed again mid-play, it starts over and still ends at rest', () => {
    const { rerender } = render(<AppIcon name="bell" playKey={0} />)
    rerender(<AppIcon name="bell" playKey={1} />)
    const interrupted = rests.splice(0)
    rerender(<AppIcon name="bell" playKey={2} />)
    act(() => { interrupted.forEach(cb => cb?.(false)) })
    expect(moving()).toBe(layersOf('bell'))
    settle()
    expect(moving()).toBe(0)
  })

  it('never moves under Reduce Motion, on mount or on a press', () => {
    mockReduceMotion = true
    const { rerender } = render(<AppIcon name="bell" play="mount" playKey={0} />)
    rerender(<AppIcon name="bell" play="mount" playKey={1} />)
    expect(moving()).toBe(0)
    expect(plays()).toBe(0)
    expect(drawn()).toBeGreaterThan(1)
  })

  it('mount waits for the device to say motion is fine, then plays once', () => {
    mockReduceMotion = true
    const { rerender } = render(<AppIcon name="bell" play="mount" />)
    mockReduceMotion = false
    rerender(<AppIcon name="bell" play="mount" color="red" />)
    expect(moving()).toBe(layersOf('bell'))
  })
})

describe('what asks an icon to play', () => {
  it('being picked: false to true, not on first render and not when left', () => {
    const seen: number[] = []
    const Probe = ({ on }: { on: boolean }) => { seen.push(usePlayWhen(on)); return null }
    const { rerender } = render(<Probe on />)
    expect(seen.at(-1)).toBe(0)
    rerender(<Probe on={false} />)
    expect(seen.at(-1)).toBe(0)
    rerender(<Probe on />)
    expect(seen.at(-1)).toBe(1)
  })

  it('a press, which still does its job', () => {
    const onPress = jest.fn()
    let last: [number, () => void] = [0, () => {}]
    const Probe = () => { last = usePlayOnPress(onPress); return null }
    render(<Probe />)
    act(() => last[1]())
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(last[0]).toBe(1)
  })

  it('Glyph passes the key on to our own icons', () => {
    const { rerender } = render(<Glyph icon="bell" size={20} color="red" playKey={0} />)
    rerender(<Glyph icon="bell" size={20} color="red" playKey={1} />)
    expect(moving()).toBe(layersOf('bell'))
  })
})
