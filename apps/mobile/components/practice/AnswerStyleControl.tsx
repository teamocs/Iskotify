import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { spacing, weight } from '../../theme/tokens'
import type { AnswerStyle } from '../../hooks/useAnswerStyle'
import { SegmentedControl } from '../ui/SegmentedControl'
import { Text } from '../ui/Text'

const SEGMENTS = [
  { value: 'as-you-go', label: 'As you go' },
  { value: 'at-end', label: 'At the end' },
] as const

interface Props {
  value: AnswerStyle
  onChange: (next: AnswerStyle) => void
  /** Drills run on a clock when answers come at the end. */
  timed?: boolean
}

/** "Show answers: as you go / at the end", with one line on what the choice does. */
export function AnswerStyleControl({ value, onChange, timed = false }: Props) {
  const { theme: t } = useTheme()
  return (
    <View style={{ gap: spacing.sm }}>
      <Text role="subheadline" style={weight('600')} maxFontSizeMultiplier={1.6}>Show answers</Text>
      <SegmentedControl segments={SEGMENTS} value={value} onChange={onChange} accessibilityLabel="Show answers" />
      <Text role="footnote" color={t.textSecondary} maxFontSizeMultiplier={1.6}>
        {value === 'as-you-go'
          ? `See the answer and why after each question.${timed ? ' No clock.' : ''}`
          : `Exam style: ${timed ? 'on a clock, with ' : ''}answers after you submit.`}
      </Text>
    </View>
  )
}
