import { ScrollView, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing, weight } from '../../theme/tokens'
import { PressableScale } from '../ui/Pressable'
import { Text } from '../ui/Text'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { focusRing, heading } from '../ui/a11y'

export interface ExamChip { slug: string; label: string }

/**
 * The Practice tab's exam chips (iOS redesign P4): a horizontal row of
 * capsules, one per exam with a runnable mock. The selected one is a maroon
 * fill with white text, the others accentSurface with accentText. A single
 * choice, so a radiogroup of radios (aria-checked), never colour alone.
 */
export function ExamChips({ chips, selected, onSelect }: { chips: ExamChip[]; selected: string | null; onSelect: (slug: string) => void }) {
  const { theme: t } = useTheme()
  if (chips.length < 2) return null
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      accessibilityLabel="Exam"
      testID="practice-exam-chips"
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: spacing.sm, paddingVertical: spacing.xs }}
    >
      {chips.map(c => {
        const on = c.slug === selected
        return (
          <PressableScale
            key={c.slug}
            onPress={() => onSelect(c.slug)}
            accessibilityRole="radio"
            accessibilityLabel={c.label}
            aria-checked={on}
            style={({ pressed, focused }) => [
              {
                minHeight: 44, minWidth: 44, paddingHorizontal: spacing.lg, borderRadius: radius.capsule,
                alignItems: 'center', justifyContent: 'center',
                backgroundColor: on ? t.accent : pressed ? t.surface2 : t.accentSurface,
              },
              focusRing(t.focusRing, focused),
            ]}
          >
            <Text role="subheadline" color={on ? t.textInverse : t.accentText} style={weight('600')} maxFontSizeMultiplier={1.6}>
              {c.label}
            </Text>
          </PressableScale>
        )
      })}
    </ScrollView>
  )
}

export interface MockCardProps {
  acronym: string
  name: string
  items: number
  minutesLabel: string
  /** An unfinished run of this mock. */
  unfinished?: { answered: number; total: number; expired: boolean; sprint: boolean } | null
  onOpen: () => void
}

/**
 * The picked mock exam: its name, its real length and a tinted button, since
 * the next step above holds the tab's one maroon action.
 */
export function MockCard({ acronym, name, items, minutesLabel, unfinished, onOpen }: MockCardProps) {
  const { theme: t } = useTheme()
  // Once its time is up a mock can only be handed in, so it is not "resumed".
  const action = !unfinished ? 'Begin' : unfinished.expired ? 'Open' : 'Resume'
  const progress = unfinished
    ? `${unfinished.sprint ? 'Study Sprint, ' : ''}${unfinished.expired ? 'time ran out, ' : ''}${unfinished.answered} of ${unfinished.total} answered`
    : null
  return (
    <Card testID="practice-mock-card">
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.xs }}>
          <Text role="footnote" color={t.textSecondary} style={weight('600')} maxFontSizeMultiplier={1.6}>
            {acronym}
          </Text>
          <Text role="title3" {...heading(3)} maxFontSizeMultiplier={1.6}>{name}</Text>
          <Text role="subheadline" color={t.textSecondary} style={{ fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.8}>
            {items} items · {minutesLabel}
          </Text>
          {progress ? (
            <Text role="subheadline" color={t.accentText} style={{ fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.8}>
              {progress}
            </Text>
          ) : null}
        </View>
        <Button
          label={action}
          accessibilityLabel={`${action} the ${acronym} ${unfinished?.sprint ? 'Study Sprint' : 'full mock'}`}
          variant="tinted"
          size="lg"
          fullWidth
          onPress={onOpen}
        />
      </View>
    </Card>
  )
}
