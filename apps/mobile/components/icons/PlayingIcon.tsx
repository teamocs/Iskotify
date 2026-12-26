import { useCallback, useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { decorative } from '../ui/a11y'
import { ARTWORK, type Layer } from './artwork'
import { IconArt } from './IconArt'
import type { AppIconName } from './names'
import { useIconSpring } from './useIconSpring'

/** Whole percents only: React Native reads "48.63%" as 63%. */
export const originOf = ([x, y]: Layer['at']) => `${Math.round((x / 24) * 100)}% ${Math.round((y / 24) * 100)}%`

const moves = (l: Layer) => !!l.pose || !!l.turn

interface Props { name: AppIconName; size: number; color: string; run: number }

function MovingLayer({ index, onRest, ...art }: Props & { index: number; onRest: (index: number, run: number) => void }) {
  const layer = ARTWORK[art.name][index]!
  const style = useIconSpring({ layer, index, run: art.run, size: art.size, onRest })
  return (
    <Animated.View testID="icon-layer" style={[StyleSheet.absoluteFill, { transformOrigin: originOf(layer.at) }, style]}>
      <IconArt name={art.name} size={art.size} color={art.color} layer={index} />
    </Animated.View>
  )
}

/** An icon in motion: one view per layer, only while it plays. `onDone` hands back to the still drawing. */
export function PlayingIcon({ onDone, ...art }: Props & { onDone: () => void }) {
  const layers = ARTWORK[art.name]
  const rested = useRef<Record<number, number>>({})
  const onRest = useCallback((index: number, run: number) => {
    rested.current[index] = run
    if (layers.every((l, i) => !moves(l) || rested.current[i] === run)) onDone()
  }, [layers, onDone])
  return (
    <View {...decorative} style={{ width: art.size, height: art.size, pointerEvents: 'none' }}>
      {layers.map((l, i) => moves(l) ? (
        <MovingLayer key={i} {...art} index={i} onRest={onRest} />
      ) : (
        <View key={i} style={StyleSheet.absoluteFill}>
          <IconArt name={art.name} size={art.size} color={art.color} layer={i} />
        </View>
      ))}
    </View>
  )
}
