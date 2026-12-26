import { View } from 'react-native'
import { router } from 'expo-router'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing } from '../../theme/tokens'
import { AppIcon } from '../icons/AppIcon'
import { Button } from '../ui/Button'
import { Skeleton } from '../ui/Skeleton'
import { ErrorState } from '../ui/ErrorState'
import { Text } from '../ui/Text'
import { decorative, heading } from '../ui/a11y'
import type { NextStep } from '../../utils/todayNextStep'

interface Props {
  step: NextStep
  onRetry: () => void
}

/** The finished-plan line (brandbook: English, calm). */
export const DONE_FOR_TODAY = 'Done for today'

/**
 * Today's wide tile, the one that dominates (direction C, "One Next Step"): a
 * white card (22pt radius, shadowSm) naming the single task to do now, with the
 * screen's only maroon action. Its icon and "Next" beside a time estimate, the
 * task in title1, a one-line reason, then one full-width button.
 */
export function NextStepCard({ step, onRetry }: Props) {
  const { theme: t } = useTheme()
  const complete = step.kind === 'done' && step.reason === 'complete'
  const body = step.kind === 'done' ? doneBody(step.reason, step.tomorrowCount) : null

  return (
    <View
      testID="next-step"
      style={{
        backgroundColor: t.surface,
        borderRadius: radius.card,
        borderCurve: 'continuous',
        boxShadow: t.shadowSm,
        padding: spacing.xl,
        gap: spacing.lg,
      }}
    >
      {step.kind === 'loading' ? (
        <View style={{ gap: spacing.md }}>
          <Skeleton accessible label="Loading your next step" width="70%" height={34} />
          <Skeleton width="90%" height={16} />
          <Skeleton height={52} radius={radius.button} />
        </View>
      ) : step.kind === 'error' ? (
        <ErrorState
          title="Couldn't load today's plan"
          body="Check your connection, then try again. Your saved progress is safe."
          onRetry={onRetry}
        />
      ) : step.kind === 'task' ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm }}>
            {/* A new step brings a new icon, which moves once as it arrives. */}
            <View {...decorative}><AppIcon key={step.route} name={step.icon} size={32} play="mount" /></View>
            <Text role="subheadline" color={t.accentText} {...heading(2)} style={{ fontWeight: '600' }}>Next</Text>
            {step.minutes != null ? (
              <Text role="subheadline" color={t.textSecondary} style={{ marginLeft: 'auto' }}>{`About ${step.minutes} min`}</Text>
            ) : null}
          </View>
          <View style={{ gap: spacing.xs }}>
            <Text role="title1" maxFontSizeMultiplier={1.3}>{step.title}</Text>
            <Text role="subheadline" color={t.textSecondary}>{step.detail}</Text>
          </View>
          <Button
            label={step.actionLabel}
            accessibilityLabel={`${step.actionLabel}, ${step.title}`}
            size="lg"
            fullWidth
            onPress={() => router.push(step.route as never)}
          />
        </>
      ) : (
        <>
          {complete ? <View {...decorative}><AppIcon name="success" size={32} color={t.success} play="mount" /></View> : null}
          <View style={{ gap: spacing.xs }}>
            <Text role="title1" {...heading(2)} maxFontSizeMultiplier={1.3}>{complete ? DONE_FOR_TODAY : 'Nothing due right now'}</Text>
            {body ? <Text role="subheadline" color={t.textSecondary}>{body}</Text> : null}
          </View>
          {/* Finished: a quiet secondary, so "done" is not undercut by a maroon push. */}
          <Button
            label="Practice anyway"
            variant={complete ? 'secondary' : 'primary'}
            size="lg"
            fullWidth
            onPress={() => router.push('/(tabs)/practice')}
          />
        </>
      )}
    </View>
  )
}

function doneBody(reason: 'complete' | 'empty', tomorrow: number): string | null {
  const items = `${tomorrow} item${tomorrow === 1 ? '' : 's'}`
  if (reason === 'complete') return tomorrow > 0 ? `${items} tomorrow` : null
  return tomorrow > 0 ? `You're ahead. ${items} will be due tomorrow.` : 'Pick something short to practice.'
}
