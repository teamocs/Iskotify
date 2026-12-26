import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing, weight } from '../../theme/tokens'
import { Text } from '../ui/Text'
import { decorative } from '../ui/a11y'
import { DateTimeline } from './DateTimeline'
import { daysUntilDate, fmtLongDate, nextDateStep, relativeDay, type DateStep, type DateStepKey } from './exploreModel'

const PASSED: Record<DateStepKey, string> = {
  apply: 'The deadline has passed',
  exam: 'This exam date has passed',
  results: 'The results date has passed',
}

/**
 * The listing page's dominant element: how soon its next date is, that date in
 * full, and the timeline when there is more than one. On ink while a date is
 * ahead; on the plain surface once they have all passed or none is announced.
 */
export function DateHero({ steps, isExam, now }: { steps: readonly DateStep[]; isExam: boolean; now?: number }) {
  const { theme: t } = useTheme()
  const next = nextDateStep(steps, now)
  const step = next ?? steps.find(s => s.key === (isExam ? 'exam' : 'apply')) ?? steps[0]
  const ink = next ? t.textInverse : t.textPrimary
  const when = next ? relativeDay(next.date, now) : null
  const noExamDate = isExam && steps.length > 0 && !steps.some(s => s.key === 'exam')

  return (
    <View
      testID="date-hero"
      style={{
        borderRadius: radius.card, borderCurve: 'continuous', overflow: 'hidden', padding: spacing.xl, gap: spacing.lg,
        backgroundColor: next ? t.textPrimary : t.surface,
      }}
    >
      {next ? (
        <View {...decorative} pointerEvents="none" style={{ position: 'absolute', top: -48, right: -40, width: 168, height: 168, borderRadius: 84, backgroundColor: t.accent, opacity: 0.9 }} />
      ) : null}
      <View style={{ gap: spacing.xs }}>
        {step ? <Text role="footnote" color={ink} style={[weight('600'), { opacity: 0.85 }]}>{step.title}</Text> : null}
        {next && when ? (
          <View accessible accessibilityLabel={daysUntilDate(next.date, now) === 0 ? `${next.noun} is today` : `${next.noun} ${when.toLowerCase()}`}>
            <Text role="numericLg" color={ink}>{when}</Text>
          </View>
        ) : (
          <Text role="title2" color={ink}>{step ? PASSED[step.key] : 'Dates to be announced'}</Text>
        )}
        {step ? <Text role="subheadline" color={ink}>{fmtLongDate(step.date)}</Text> : null}
        {noExamDate ? <Text role="footnote" color={ink} style={{ opacity: 0.85 }}>Exam date to be announced</Text> : null}
      </View>
      {steps.length > 1 ? <DateTimeline steps={steps} inverse={!!next} now={now} /> : null}
    </View>
  )
}
