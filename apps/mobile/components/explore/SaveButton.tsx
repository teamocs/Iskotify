import { useEffect, useRef } from 'react'
import { View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { Bookmark1Outlined, CheckCircle1Outlined } from '@lineiconshq/free-icons'
import { useTheme } from '../../theme/ThemeContext'
import { motion, radius } from '../../theme/tokens'
import { usePlatformCapabilities } from '../../hooks/usePlatformCapabilities'
import { PressableScale } from '../ui/Pressable'
import { decorative, focusRing } from '../ui/a11y'

/**
 * Save to Focus, on a listing row: a bookmark that turns to a check once it
 * is saved, with one quiet settle (none under Reduce Motion).
 */
export function SaveButton({ title, saved, onPress }: { title: string; saved: boolean; onPress: () => void }) {
  const { theme: t } = useTheme()
  const { reduceMotion } = usePlatformCapabilities()
  const scale = useSharedValue(1)
  const was = useRef(saved)
  useEffect(() => {
    if (was.current === saved) return
    was.current = saved
    if (saved && !reduceMotion) scale.value = withSequence(withTiming(0.7, { duration: 0 }), withSpring(1, motion.spring.snappy))
  }, [saved, reduceMotion, scale])
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={saved ? `${title} is in Focus. Remove from Focus` : `Add ${title} to Focus`}
      accessibilityHint={saved ? undefined : 'Keeps it in your Focus list and shows its dates on Today'}
      style={({ pressed, hovered, focused }) => [
        {
          width: 48, height: 48, alignSelf: 'center', alignItems: 'center', justifyContent: 'center',
          borderRadius: radius.capsule, backgroundColor: pressed || hovered ? t.surface2 : 'transparent',
        },
        focusRing(t.focusRing, focused),
      ]}
    >
      <Animated.View style={style}>
        <View {...decorative}>
          <Lineicons icon={saved ? CheckCircle1Outlined : Bookmark1Outlined} size={20} color={saved ? t.accentText : t.textSecondary} />
        </View>
      </Animated.View>
    </PressableScale>
  )
}
