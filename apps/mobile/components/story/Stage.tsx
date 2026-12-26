import { useEffect, type ReactNode } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import { motion } from '../../theme/tokens'
import { useTheme } from '../../theme/ThemeContext'
import { usePlatformCapabilities } from '../../hooks/usePlatformCapabilities'

/** Diameter of the disc while it is only the bell's round ground. */
export const SEED = 208

/**
 * The maroon stage the story plays on. It is one disc: it starts as the round
 * ground behind the bell, floods the screen when he rings, and drains away to
 * show the form underneath when the story ends.
 */
export function Stage({ open, seeded = false, leaving, onLeft, children }: {
  /** False holds the disc at bell size. */
  open: boolean
  /** Start from the bell-sized disc; otherwise the stage opens from nothing. */
  seeded?: boolean
  leaving: boolean
  onLeft: () => void
  children: ReactNode
}) {
  const { theme: t } = useTheme()
  const { reduceMotion } = usePlatformCapabilities()
  const { width, height } = useWindowDimensions()
  const full = Math.ceil(Math.hypot(width, height)) + 80
  const rest = SEED / full
  const disc = useSharedValue(reduceMotion ? 1 : seeded ? rest * 0.4 : 0)
  // Opening from nothing, the white drawing waits until the maroon is behind it.
  const content = useSharedValue(reduceMotion || seeded ? 1 : 0)

  useEffect(() => {
    if (leaving) {
      const done = (finished?: boolean) => {
        'worklet'
        if (finished) runOnJS(onLeft)()
      }
      // Reduce Motion: the whole stage fades where it stands.
      if (reduceMotion) {
        content.value = withTiming(0, { duration: motion.duration.reduced }, done)
        return
      }
      content.value = withTiming(0, { duration: motion.duration.fade })
      disc.value = withDelay(motion.duration.fade, withTiming(0, { duration: motion.story.travel, easing: Easing.in(Easing.cubic) }, done))
      return
    }
    if (reduceMotion) { disc.value = 1; content.value = 1; return }
    if (open && !seeded) content.value = withDelay(motion.story.flood * 0.6, withTiming(1, { duration: motion.duration.fade }))
    disc.value = open
      ? withTiming(1, { duration: motion.story.flood, easing: Easing.inOut(Easing.cubic) })
      : withTiming(rest, { duration: motion.story.beat, easing: Easing.out(Easing.cubic) })
    // onLeft is read when the disc has gone; it does not restart the motion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, leaving, reduceMotion, rest])

  const discStyle = useAnimatedStyle(() => ({
    opacity: reduceMotion ? content.value : 1,
    transform: [{ scale: disc.value }],
  }))
  const contentStyle = useAnimatedStyle(() => ({ opacity: content.value }))

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: leaving ? 'transparent' : t.bg, pointerEvents: leaving ? 'none' : 'auto' }]}>
      {/* The clock and battery sit on the maroon; the app's dark bar returns with the form. */}
      {open && !leaving ? <StatusBar style="light" /> : null}
      {/* Its own clip: the disc is larger than the window, and a clipped box
          that also held the buttons would scroll when one takes focus (web). */}
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', pointerEvents: 'none' }]}>
        <Animated.View
          style={[{
            position: 'absolute', width: full, height: full, borderRadius: full / 2, backgroundColor: t.accent,
            left: (width - full) / 2, top: (height - full) / 2,
          }, discStyle]}
        />
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, contentStyle]}>{children}</Animated.View>
    </View>
  )
}
