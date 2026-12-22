import { View } from 'react-native'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { Bulb2Outlined } from '@lineiconshq/free-icons'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing, weight } from '../../theme/tokens'
import { decorative } from '../ui/a11y'
import { Text } from '../ui/Text'
import { optionLetter } from './OptionList'
import type { ReviewCardProps } from './ReviewCard'

export const AI_ASSISTED_CAPTION =
  'AI-assisted: the answer choices or explanation were written with AI and reviewed by our team.'

type Props = Pick<ReviewCardProps, 'correctIndex' | 'explanation' | 'optionExplanations' | 'strategyTip' | 'aiAssisted'>

/**
 * Why the answer is right, why the others are not, a tip, and the AI note: each
 * only when the question has it. Free for everyone (not part of Full Access).
 * Shared by the results review and the feedback shown while practising.
 */
export function AnswerExplanation({ correctIndex, explanation, optionExplanations, strategyTip, aiAssisted }: Props) {
  const { theme: t } = useTheme()
  const wrongRows = (optionExplanations ?? [])
    .map((text, i) => ({ i, text }))
    .filter((r): r is { i: number; text: string } => !!r.text && r.text.trim().length > 0 && r.i !== correctIndex)
  const tip = strategyTip?.trim()

  return (
    <>
      {explanation ? (
        <View style={{ backgroundColor: t.successSurface, borderRadius: radius.button, borderCurve: 'continuous', padding: spacing.md, gap: spacing.xs }}>
          <Text role="footnote" color={t.successStrong} style={weight('600')} maxFontSizeMultiplier={1.4}>
            Why {optionLetter(correctIndex)} is correct
          </Text>
          <Text role="body" maxFontSizeMultiplier={1.6}>{explanation}</Text>
        </View>
      ) : null}

      {wrongRows.length > 0 ? (
        <View style={{ backgroundColor: t.surfaceSubtle, borderRadius: radius.button, borderCurve: 'continuous', padding: spacing.md, gap: spacing.xs }}>
          <Text role="footnote" color={t.textSecondary} style={weight('600')} maxFontSizeMultiplier={1.4}>Why the others are wrong</Text>
          {wrongRows.map(r => (
            <Text key={r.i} role="subheadline" color={t.textSecondary} maxFontSizeMultiplier={1.6}>
              <Text role="subheadline" style={weight('600')}>{optionLetter(r.i)}. </Text>
              {r.text}
            </Text>
          ))}
        </View>
      ) : null}

      {tip ? (
        <View
          accessible
          accessibilityLabel={`Strategy tip: ${tip}`}
          style={{
            flexDirection: 'row', alignSelf: 'flex-start', gap: spacing.sm,
            backgroundColor: t.warningSurface, borderWidth: 1, borderColor: t.warningBorder,
            borderRadius: radius.button, borderCurve: 'continuous', paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
          }}
        >
          <View {...decorative} style={{ paddingTop: 2 }}>
            <Lineicons icon={Bulb2Outlined} size={16} color={t.warningStrong} />
          </View>
          <Text role="subheadline" color={t.warningStrong} style={[{ flex: 1 }, weight('600')]} maxFontSizeMultiplier={1.5}>{tip}</Text>
        </View>
      ) : null}

      {aiAssisted ? (
        <Text role="footnote" color={t.textSecondary} maxFontSizeMultiplier={1.6}>{AI_ASSISTED_CAPTION}</Text>
      ) : null}
    </>
  )
}
