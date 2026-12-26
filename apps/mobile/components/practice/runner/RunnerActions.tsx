import { View } from 'react-native'
import { ChevronLeftOutlined } from '@lineiconshq/free-icons'
import { useTheme } from '../../../theme/ThemeContext'
import { radius, spacing } from '../../../theme/tokens'
import { Button } from '../../ui/Button'
import { PressableScale } from '../../ui/Pressable'
import { Text } from '../../ui/Text'
import { focusRing } from '../../ui/a11y'
import { GlassIconButton } from '../../navigation/GlassIconButton'

interface Labels {
  back?: string
  skip?: string
  next?: string
  review?: string
}

interface Props {
  isLast: boolean
  canGoBack: boolean
  /** The current question has an answer: the button reads Next (else a quiet Skip). */
  answered: boolean
  /** submit() is in flight — every control goes inert. */
  submitting?: boolean
  onBack: () => void
  /** Moving on from an unanswered question. Defaults to onNext. */
  onSkip?: () => void
  onNext: () => void
  /** Opens the review sheet. The last question never submits directly. */
  onReview: () => void
  /** Answers as you go: the pick is not checked yet, so the primary reads Check. */
  onCheck?: () => void
  /** The last question's button (default Review). */
  lastLabel?: string
  /** Opens the question overview. Omit when the side panel is already on screen. */
  onQuestions?: () => void
  /** Section-locked exams: the last question of a section finishes it instead. */
  lastInSection?: boolean
  onFinishSection?: () => void
  /** Spoken names, when a runner wants fuller ones than the visible words. */
  labels?: Labels
}

/**
 * The runner's bottom bar content (iOS redesign P4): Previous (a glass icon
 * circle) · Questions (gray) · the way on. That is a quiet Skip until the
 * question is answered, then the maroon Next; on the last question it is
 * Review, which opens the review sheet and never submits. When answers show as
 * you go, a pick is checked first (Check), and the last question reads Finish. A section-locked
 * exam's last question in a section reads Finish section. On a narrow screen or at
 * large text the last button takes its own line, so every control stays whole.
 */
export function RunnerActions({
  isLast, canGoBack, answered, submitting = false, onBack, onSkip, onNext, onReview, onQuestions, onCheck, lastLabel = 'Review',
  lastInSection = false, onFinishSection, labels,
}: Props) {
  const { theme: t } = useTheme()

  let primary: { label: string; a11y?: string; quiet?: boolean; onPress: () => void }
  if (onCheck) primary = { label: 'Check', a11y: 'Check my answer', onPress: onCheck }
  else if (isLast) primary = { label: lastLabel, a11y: labels?.review, onPress: onReview }
  else if (lastInSection && onFinishSection) primary = { label: 'Finish section', onPress: onFinishSection }
  else if (answered) primary = { label: 'Next', a11y: labels?.next, onPress: onNext }
  else primary = { label: 'Skip', a11y: labels?.skip, quiet: true, onPress: onSkip ?? onNext }

  return (
    <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm }}>
      <GlassIconButton
        icon={ChevronLeftOutlined}
        accessibilityLabel={labels?.back ?? 'Previous question'}
        onPress={onBack}
        disabled={!canGoBack || submitting}
      />
      {onQuestions ? (
        <PressableScale
          onPress={onQuestions}
          disabled={submitting}
          accessibilityRole="button"
          accessibilityLabel="All questions"
          aria-disabled={submitting}
          style={({ pressed, focused }) => [
            {
              minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: radius.capsule,
              alignItems: 'center', justifyContent: 'center',
              backgroundColor: pressed ? t.border : t.surface2,
            },
            focusRing(t.focusRing, focused),
          ]}
        >
          <Text role="headline" chrome>Questions</Text>
        </PressableScale>
      ) : null}
      <Button
        label={primary.label}
        accessibilityLabel={primary.a11y}
        disabled={submitting}
        onPress={primary.onPress}
        variant={primary.quiet ? 'secondary' : 'primary'}
        shape="pill"
        style={{ flexGrow: 1, maxWidth: '100%' }}
      />
    </View>
  )
}
