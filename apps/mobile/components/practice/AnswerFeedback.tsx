import { useEffect } from 'react'
import { AccessibilityInfo, Platform, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useTheme } from '../../theme/ThemeContext'
import { motion, spacing, weight } from '../../theme/tokens'
import { usePlatformCapabilities } from '../../hooks/usePlatformCapabilities'
import { Text } from '../ui/Text'
import { AnswerExplanation } from './AnswerExplanation'
import { reviewStatusLine, type ReviewCardProps } from './ReviewCard'

interface Props extends Pick<ReviewCardProps, 'correctIndex' | 'selectedIndex' | 'explanation' | 'optionExplanations' | 'strategyTip' | 'aiAssisted'> {
  /** The student checked this question. Before that nothing shows. */
  checked: boolean
}

/**
 * What a student sees under the choices right after "Check" (UX audit F14):
 * the same kind status line and explanation as the results review, eased in
 * once. Always mounted, so the live region is there before its words are and
 * the outcome is spoken (iOS has no live regions: it is announced).
 */
export function AnswerFeedback({ checked, correctIndex, selectedIndex, ...why }: Props) {
  const { theme: t } = useTheme()
  const { reduceMotion } = usePlatformCapabilities()
  const status = checked ? reviewStatusLine(correctIndex, selectedIndex, !!why.explanation) : null
  const shown = useSharedValue(0)

  useEffect(() => {
    if (!status) { shown.value = 0; return }
    shown.value = withTiming(1, {
      duration: reduceMotion ? motion.duration.reduced : motion.duration.page,
      easing: Easing.out(Easing.cubic),
    })
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(status)
    // Shared values are stable; the words alone start it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])

  const eased = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: reduceMotion ? 0 : (1 - shown.value) * motion.pageTravel }],
  }))

  return (
    <Animated.View testID="answer-feedback" style={[{ gap: spacing.md }, eased]}>
      <View accessibilityLiveRegion="polite">
        {status ? (
          <Text
            role="headline"
            color={selectedIndex === correctIndex ? t.successStrong : t.textPrimary}
            style={weight('600')}
            maxFontSizeMultiplier={1.6}
          >
            {status}
          </Text>
        ) : null}
      </View>
      {checked ? <AnswerExplanation correctIndex={correctIndex} {...why} /> : null}
    </Animated.View>
  )
}
