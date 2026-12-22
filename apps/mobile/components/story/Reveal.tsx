import { useEffect, type ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated'
import { motion } from '../../theme/tokens'
import { usePlatformCapabilities } from '../../hooks/usePlatformCapabilities'

/**
 * One thing entering a story scene: it drops or rises into place and settles.
 * Under Reduce Motion it fades in where it stands.
 */
export function Reveal({ from = 24, tilt = 0, delay = 0, style, children, testID }: {
  /** Points it travels; negative drops from above. */
  from?: number
  tilt?: number
  delay?: number
  style?: StyleProp<ViewStyle>
  children: ReactNode
  testID?: string
}) {
  const { reduceMotion } = usePlatformCapabilities()
  const p = useSharedValue(0)
  useEffect(() => {
    p.value = reduceMotion
      ? withTiming(1, { duration: motion.duration.reduced })
      : withDelay(delay, withSpring(1, motion.story.settle))
    // Once, as it enters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const animated = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, p.value * 1.6)),
    transform: reduceMotion ? [] : [{ translateY: (1 - p.value) * from }, { rotate: `${(1 - p.value) * tilt}deg` }],
  }))
  return <Animated.View testID={testID} style={[style, animated]}>{children}</Animated.View>
}
