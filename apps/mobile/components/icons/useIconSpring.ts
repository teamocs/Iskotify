import { useEffect } from 'react'
import {
  Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated'
import { motion } from '../../theme/tokens'
import type { Layer } from './artwork'

const m = motion.icon

/**
 * The one engine behind every icon: a layer is pushed to its pose and springs
 * home (or makes one turn), once per `run`. A single value drives it, 0 at
 * rest and 1 at the pose, so it always ends exactly where it was drawn.
 */
export function useIconSpring({ layer, index, run, size, onRest }: {
  layer: Layer
  index: number
  run: number
  size: number
  /** Called when this layer has come to rest. Keep it stable. */
  onRest: (index: number, run: number) => void
}) {
  const p = useSharedValue(0)
  const { pose = {}, spring = 'body', turn, wait = 0 } = layer

  useEffect(() => {
    const rest = (finished?: boolean) => {
      'worklet'
      if (finished) runOnJS(onRest)(index, run)
    }
    if (turn) p.value = 0
    p.value = withDelay(wait * m.stagger, turn
      ? withTiming(1, { duration: m.turn, easing: Easing.inOut(Easing.quad) }, rest)
      : withSequence(
        withTiming(1, { duration: m.push, easing: Easing.out(Easing.cubic) }),
        withSpring(0, m[spring], rest),
      ))
  }, [p, run, index, onRest, turn, wait, spring])

  const unit = size / 24
  return useAnimatedStyle(() => {
    const k = p.value
    const grow = (to: number | undefined) => 1 + ((to ?? 1) - 1) * k
    if (turn) return { transform: [{ rotate: `${turn * k}deg` }] }
    // Seen from far away, so a cover turns without ballooning towards the eye.
    if (pose.flip) return { transform: [{ perspective: size * 8 }, { rotateY: `${pose.flip * k}deg` }] }
    const move = [{ translateX: (pose.x ?? 0) * k * unit }, { translateY: (pose.y ?? 0) * k * unit }]
    const opacity = Math.min(1, Math.max(0, grow(pose.opacity)))
    // A squash and a turn never share a view: Android draws the pair as a tilted box.
    if (pose.scaleX || pose.scaleY) {
      return { opacity, transform: [...move, { scaleX: grow(pose.scaleX) }, { scaleY: grow(pose.scaleY) }] }
    }
    return { opacity, transform: [...move, { rotate: `${(pose.rotate ?? 0) * k}deg` }, { scale: grow(pose.scale) }] }
  })
}
