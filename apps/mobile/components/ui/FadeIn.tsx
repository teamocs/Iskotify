import { useEffect, type ReactNode } from 'react'
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import { motion } from '../../theme/tokens'
import { usePlatformCapabilities } from '../../hooks/usePlatformCapabilities'

/**
 * Fades its content in once, when it mounts: a section that opens, or a line
 * that arrives last (`delay`). It takes its space at once, so nothing below
 * moves twice. Shown straight away under Reduce Motion.
 */
export function FadeIn({ children, delay = 0, testID }: { children: ReactNode; delay?: number; testID?: string }) {
  const { reduceMotion } = usePlatformCapabilities()
  const shown = useSharedValue(reduceMotion ? 1 : 0)
  useEffect(() => {
    shown.value = reduceMotion ? 1 : withDelay(delay, withTiming(1, { duration: motion.duration.fade }))
    // Once per mount: re-renders never replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const style = useAnimatedStyle(() => ({ opacity: shown.value }))
  return <Animated.View testID={testID} style={style}>{children}</Animated.View>
}
