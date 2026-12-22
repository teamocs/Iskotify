import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { motion, spacing, weight } from '../../theme/tokens'
import { FadeIn } from '../ui/FadeIn'
import { InsetGroup, InsetRow } from '../ui/InsetGroup'
import { ProgressBar } from '../ui/ProgressBar'
import { Text } from '../ui/Text'
import { nextFocusSubtest, type SubtestRow } from '../../utils/subtestBreakdown'

export const FOCUS_HINT = 'Focus here next'

/**
 * "By skill" (iOS redesign P4): one inset-group row per subtest / section
 * with a thin 4pt bar and the raw count beside the tabular percent. Every bar
 * uses the same neutral accent tone whatever the score (no red/green
 * verdicts); the weakest one carries the calm hint "Focus here next". The bars
 * fill one after another, then the hint appears, so the eye ends on it.
 */
export function ResultsBreakdown({ rows, inset = false }: { rows: SubtestRow[]; inset?: boolean }) {
  const { theme: t } = useTheme()
  const focus = nextFocusSubtest(rows)
  if (rows.length === 0) return null
  // The first bars only: a long list must not keep the hint waiting.
  const fillDelay = (i: number) => motion.stagger * (Math.min(i, 5) + 1)
  return (
    <InsetGroup header="By skill" inset={inset} testID="results-by-skill">
      {rows.map((r, i) => {
        const focused = r.name === focus
        const count = `${r.correct} of ${r.total} correct`
        return (
          <InsetRow
            key={r.name}
            title={r.name}
            subtitle={count}
            accessibilityLabel={`${r.name}, ${count}, ${r.pct}%${focused ? `, ${FOCUS_HINT}` : ''}`}
            trailing={(
              <Text role="headline" color={t.textSecondary} style={{ fontVariant: ['tabular-nums'], minWidth: 48, textAlign: 'right' }} maxFontSizeMultiplier={1.6}>
                {r.pct}%
              </Text>
            )}
            below={(
              <View style={{ gap: spacing.xs }}>
                <ProgressBar value={r.pct / 100} label={`${r.name} score`} height={4} fillDelay={fillDelay(i)} />
                {focused ? (
                  <FadeIn delay={fillDelay(rows.length - 1) + motion.duration.bar}>
                    <Text role="footnote" color={t.accentText} style={weight('600')} maxFontSizeMultiplier={1.6}>{FOCUS_HINT}</Text>
                  </FadeIn>
                ) : null}
              </View>
            )}
          />
        )
      })}
    </InsetGroup>
  )
}
