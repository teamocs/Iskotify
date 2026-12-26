import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated'
import { motion } from '../../theme/tokens'
import { usePlatformCapabilities } from '../../hooks/usePlatformCapabilities'
import { decorative } from '../ui/a11y'
import { AMBER, FLAT } from './kuyaParts'

const STEP = 32

function Diamond({ side, color, delay, on }: { side: number; color: string; delay: number; on: boolean }) {
  const { reduceMotion } = usePlatformCapabilities()
  const p = useSharedValue(0)
  useEffect(() => {
    const to = on ? 1 : 0
    p.value = reduceMotion
      ? withTiming(to, { duration: motion.duration.reduced })
      : withDelay(on ? delay : 0, withSpring(to, motion.story.settle))
  }, [on, delay, reduceMotion, p])
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, p.value),
    transform: [{ scaleY: FLAT }, { scale: reduceMotion ? 1 : p.value }],
  }))
  return (
    <Animated.View style={[{ width: side, height: side }, style]}>
      <View style={{ flex: 1, backgroundColor: color, transform: [{ rotate: '45deg' }] }} />
    </Animated.View>
  )
}

/**
 * A banig mat woven a row at a time: each finished row lays its diamonds from
 * the middle outwards. The pattern is the inlay on Kuya Baw's cap.
 */
export function BanigMat({ rows, done, width }: { rows: number; done: number; width: number }) {
  const columns = Math.max(5, Math.min(11, Math.floor(width / 38) | 1))
  const cell = width / columns
  const side = cell / Math.SQRT2
  const mid = (columns - 1) / 2
  return (
    <View {...decorative} testID="banig-mat" style={{ width, height: cell * FLAT * rows * 1.02 }}>
      {Array.from({ length: rows }, (_, r) => (
        <View
          key={r}
          style={{
            position: 'absolute', left: 0, right: 0, height: cell * FLAT, top: r * cell * FLAT,
            flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center',
          }}
        >
          {Array.from({ length: columns }, (_c, c) => (
            <View key={c} style={{ width: cell, height: cell * FLAT, alignItems: 'center', justifyContent: 'center' }}>
              <Diamond side={side} color={(r + c) % 3 === 0 ? AMBER : '#FFFFFF'} delay={Math.abs(c - mid) * STEP} on={r < done} />
            </View>
          ))}
        </View>
      ))}
    </View>
  )
}

function Piece({ i, count, play, spread, color }: { i: number; count: number; play: number; spread: number; color: string }) {
  const { reduceMotion } = usePlatformCapabilities()
  const p = useSharedValue(1)
  useEffect(() => {
    if (!play || reduceMotion) return
    p.value = 0
    p.value = withDelay((i % 4) * STEP, withTiming(1, { duration: motion.story.count + motion.story.beat }))
  }, [play, reduceMotion, i, p])
  const angle = (i / count) * Math.PI * 2 + (i % 2) * 0.3
  const reach = spread * (0.55 + ((i * 37) % 45) / 100)
  const style = useAnimatedStyle(() => {
    const t = p.value
    const eased = 1 - (1 - t) * (1 - t) * (1 - t)
    return {
      opacity: t >= 1 ? 0 : Math.min(1, (1 - t) * 2.2),
      transform: [
        { translateX: Math.cos(angle) * reach * eased },
        { translateY: Math.sin(angle) * reach * eased * 0.8 + t * t * spread * 0.5 },
        { scaleY: FLAT },
      ],
    }
  })
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${45 + p.value * 180}deg` }] }))
  return (
    <Animated.View style={[{ position: 'absolute', width: 14, height: 14 }, style]}>
      <Animated.View style={[{ flex: 1, backgroundColor: color }, turn]} />
    </Animated.View>
  )
}

/** One burst of banig diamonds, for a real completion only. `play` counts bursts. */
export function BanigBurst({ play, spread, tone = 'dark' }: { play: number; spread: number; tone?: 'dark' | 'light' }) {
  const { reduceMotion } = usePlatformCapabilities()
  if (reduceMotion) return null
  const COUNT = 18
  return (
    <View {...decorative} style={{ position: 'absolute', alignItems: 'center', justifyContent: 'center', width: 0, height: 0, pointerEvents: 'none' }}>
      {Array.from({ length: COUNT }, (_, i) => (
        <Piece key={i} i={i} count={COUNT} play={play} spread={spread} color={i % 3 === 0 ? AMBER : tone === 'dark' ? '#FFFFFF' : '#800000'} />
      ))}
    </View>
  )
}
