/**
 * What only shows on a phone: React Native reads a transform origin's whole
 * numbers only ("48.63%" becomes 63%, and the part flies off the screen),
 * Android cannot squash and turn one view (the diamonds became tilted boxes),
 * and the system's status bar sits on the maroon stage.
 */
import React from 'react'
import { StyleSheet, Text } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { render, screen } from '@testing-library/react-native'
import { BanigBurst, BanigMat } from '../Banig'
import { GRID, origin } from '../kuyaParts'
import { Stage } from '../Stage'
import { StoryDots } from '../StoryDots'

// React Native's own parser; it ships without types.
const processTransformOrigin = jest.requireActual<{ default: (o: string) => (string | number)[] }>(
  'react-native/Libraries/StyleSheet/processTransformOrigin',
).default

describe("Kuya Baw's joints", () => {
  it('are read by React Native where they were drawn', () => {
    for (const [x, y] of [[147, 285], [365, 285], [256, 249], [256, 380], [256, 318], [256, 235], [256, 112], [381, 112]] as const) {
      const [left, top] = processTransformOrigin(origin(x, y)).map(v => parseFloat(String(v))) as [number, number]
      expect(Math.abs(left - (x / GRID) * 100)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(top - (y / GRID) * 100)).toBeLessThanOrEqual(0.5)
    }
  })
})

describe('the status bar on the stage', () => {
  const stage = (open: boolean, leaving: boolean) => (
    <Stage open={open} leaving={leaving} onLeft={jest.fn()}><Text>x</Text></Stage>
  )
  it('is light only while the maroon fills the screen', () => {
    render(stage(false, false))
    expect(screen.UNSAFE_queryAllByType(StatusBar)).toHaveLength(0)
    screen.rerender(stage(true, false))
    expect(screen.UNSAFE_getByType(StatusBar).props.style).toBe('light')
    screen.rerender(stage(true, true))
    expect(screen.UNSAFE_queryAllByType(StatusBar)).toHaveLength(0)
  })
})

describe('the banig diamonds', () => {
  type Node = { props: { style?: unknown }; children: (Node | string)[] | null }
  const transforms = (node: Node | string | null): Record<string, unknown>[] => {
    if (!node || typeof node === 'string') return []
    const flat = (StyleSheet.flatten(node.props.style as object) ?? {}) as { transform?: Record<string, unknown>[] }
    const own = flat.transform ? [Object.assign({}, ...flat.transform)] : []
    return [...own, ...(node.children ?? []).flatMap(transforms)]
  }
  it.each([
    ['the mat', <BanigMat key="m" rows={2} done={2} width={320} />],
    ['the burst', <BanigBurst key="b" play={1} spread={200} />],
    ['the scene dots', <StoryDots key="d" current={1} total={3} />],
  ])('%s never squash and turn one view', (_name, ui) => {
    render(ui)
    const all = transforms(screen.toJSON() as unknown as Node)
    expect(all.some(t => 'scaleY' in t)).toBe(true)
    expect(all.some(t => 'rotate' in t)).toBe(true)
    expect(all.filter(t => 'scaleY' in t && 'rotate' in t)).toEqual([])
  })
})
