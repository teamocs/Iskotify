import { useEffect } from 'react'
import { View, type ViewStyle } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import { useTheme } from '../../theme/ThemeContext'
import { motion, radius, type Theme } from '../../theme/tokens'
import { usePlatformCapabilities } from '../../hooks/usePlatformCapabilities'

interface Props {
  /** 0–1. Clamped. */
  value: number
  /** Accessible name, e.g. "Science readiness". Required: a bar alone says nothing. */
  label: string
  tone?: 'accent' | 'success' | 'warning' | 'danger'
  height?: number
  /** Fill from empty once, this many ms after mounting. Omit for a bar that is simply there. */
  fillDelay?: number
}

const FILL: Record<NonNullable<Props['tone']>, keyof Theme> = {
  // accentText: a maroon-family fill that reads clearly on the track.
  accent: 'accentText', success: 'success', warning: 'warning', danger: 'danger',
}

/** The fill sliding in from the left edge: transform only, so its round end keeps its shape. */
function SlidingFill({ delay, style }: { delay: number; style: ViewStyle }) {
  const { reduceMotion } = usePlatformCapabilities()
  const away = useSharedValue(reduceMotion ? 0 : -100)
  useEffect(() => {
    if (!reduceMotion) away.value = withDelay(delay, withTiming(0, { duration: motion.duration.bar, easing: Easing.out(Easing.cubic) }))
    // Once per mount: re-renders never replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: `${away.value}%` }] }))
  return <Animated.View style={[style, slide]} />
}

/** Linear progress. Pair with visible text (StatNumber / caption) for the value. */
export function ProgressBar({ value, label, tone = 'accent', height = 6, fillDelay }: Props) {
  const { theme: t } = useTheme()
  const pct = Math.round(Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)) * 100)
  const fill: ViewStyle = { width: `${pct}%`, height: '100%', borderRadius: radius.capsule, backgroundColor: t[FILL[tone]] }
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      style={{ height, borderRadius: radius.capsule, backgroundColor: t.surface2, overflow: 'hidden' }}
    >
      {fillDelay === undefined ? <View style={fill} /> : <SlidingFill delay={fillDelay} style={fill} />}
    </View>
  )
}
