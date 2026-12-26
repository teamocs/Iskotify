import { useWindowDimensions, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { spacing, weight } from '../../theme/tokens'
import { Text } from '../ui/Text'
import { decorative } from '../ui/a11y'
import { daysUntilDate, fmtShortDate, nextDateStep, type DateStep } from './exploreModel'

const DOT = 12
/** Three dates fit side by side from this many points of width at 1x text. */
const ROW_MIN = 300

/**
 * A listing's dates as one thin line: apply, exam, results, only those the
 * catalog holds. The next one is a filled dot; a passed one is dimmed and says
 * "Passed". Side by side, or stacked when the text is too large for that.
 */
export function DateTimeline({ steps, inverse = false, now }: {
  steps: readonly DateStep[]
  /** White on the ink card. */
  inverse?: boolean
  now?: number
}) {
  const { theme: t } = useTheme()
  const { width, fontScale } = useWindowDimensions()
  const stacked = width / fontScale < ROW_MIN
  const ink = inverse ? t.textInverse : t.textPrimary
  const next = nextDateStep(steps, now)

  return (
    <View testID="date-timeline" style={{ flexDirection: stacked ? 'column' : 'row' }}>
      {steps.map((s, i) => {
        const past = (daysUntilDate(s.date, now) ?? 0) < 0
        const last = i === steps.length - 1
        return (
          <View
            key={s.key}
            testID={`date-step-${s.key}`}
            accessible
            style={{ flex: stacked ? undefined : 1, flexDirection: stacked ? 'row' : 'column', gap: stacked ? spacing.md : spacing.sm }}
          >
            <View {...decorative} style={{ flexDirection: stacked ? 'column' : 'row', alignItems: 'center' }}>
              <View
                style={{
                  width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 2, borderColor: ink,
                  backgroundColor: s === next || past ? ink : 'transparent', opacity: past ? 0.5 : 1,
                }}
              />
              {last ? null : <View style={{ flex: 1, minWidth: 2, minHeight: 2, backgroundColor: ink, opacity: 0.35 }} />}
            </View>
            <View style={{ flexShrink: 1, paddingRight: spacing.sm, paddingBottom: stacked && !last ? spacing.md : 0, opacity: past ? 0.8 : 1 }}>
              <Text role="footnote" color={ink} style={[weight('600'), { fontVariant: ['tabular-nums'] }]}>{fmtShortDate(s.date)}</Text>
              <Text role="caption" color={ink}>{s.label}</Text>
              {past ? <Text role="caption" color={ink}>Passed</Text> : null}
            </View>
          </View>
        )
      })}
    </View>
  )
}
