import { useEffect } from 'react'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { ChevronDownOutlined } from '@lineiconshq/free-icons'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { usePlatformCapabilities } from '../../hooks/usePlatformCapabilities'
import { decorative } from './a11y'

/**
 * The arrow on a section that opens: down when closed, turned up when open.
 * Decorative, so the button that holds it must report aria-expanded.
 */
export function OpenChevron({ open, size = 18 }: { open: boolean; size?: number }) {
  const { theme: t } = useTheme()
  const { reduceMotion } = usePlatformCapabilities()
  const turn = useSharedValue(open ? 180 : 0)
  useEffect(() => {
    const to = open ? 180 : 0
    turn.value = reduceMotion ? to : withTiming(to, { duration: motion.curve.snappy.duration })
  }, [open, reduceMotion, turn])
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }))
  return (
    <Animated.View {...decorative} style={style}>
      <Lineicons icon={ChevronDownOutlined} size={size} color={t.textSecondary} />
    </Animated.View>
  )
}
