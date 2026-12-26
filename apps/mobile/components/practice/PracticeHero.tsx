import { ScrollView, View } from 'react-native'
import Svg, { Line } from 'react-native-svg'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing, weight } from '../../theme/tokens'
import { AppIcon } from '../icons/AppIcon'
import { PressableScale } from '../ui/Pressable'
import { Text } from '../ui/Text'
import { Button } from '../ui/Button'
import { ProgressBar } from '../ui/ProgressBar'
import { decorative, focusRing, heading } from '../ui/a11y'

export interface ExamChip { slug: string; label: string }

/**
 * The Practice tab's exam chips (iOS redesign P4): a horizontal row of
 * capsules, one per exam with a runnable mock. The selected one is a semibold
 * tinted capsule, the others plain words: the maroon fill belongs to the
 * ticket's button. A single choice, so a radiogroup of radios (aria-checked).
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
                backgroundColor: on ? t.accentSurface : pressed ? t.surface2 : 'transparent',
              },
              focusRing(t.focusRing, focused),
            ]}
          >
            <Text role="subheadline" color={on ? t.accentText : t.textSecondary} style={weight(on ? '600' : '400')} maxFontSizeMultiplier={1.6}>
              {c.label}
            </Text>
          </PressableScale>
        )
      })}
    </ScrollView>
  )
}

export interface ExamTicketProps {
  acronym: string
  name: string
  items: number
  minutesLabel: string
  /** An unfinished run of this mock. */
  unfinished?: { answered: number; total: number; expired: boolean; sprint: boolean } | null
  onOpen: () => void
}

/** The bite out of each side of the ticket (pt). */
const NOTCH = 20

/** The tear line across the ticket: a row of dots between two notches in the page's own colour. */
function TearLine() {
  const { theme: t } = useTheme()
  const bite = { position: 'absolute', width: NOTCH, height: NOTCH, borderRadius: NOTCH / 2, backgroundColor: t.bg } as const
  return (
    <View {...decorative} style={{ height: NOTCH, justifyContent: 'center', paddingHorizontal: NOTCH }}>
      {/* Drawn, not a dashed border: Android draws a one-sided dashed border unevenly. */}
      <Svg width="100%" height={2}>
        <Line x1={1} y1={1} x2="100%" y2={1} stroke={t.accentBorder} strokeWidth={2} strokeDasharray="0.1 7" strokeLinecap="round" />
      </Svg>
      <View style={[bite, { left: -NOTCH / 2 }]} />
      <View style={[bite, { right: -NOTCH / 2 }]} />
    </View>
  )
}

function Fact({ value, label }: { value: string; label: string }) {
  const { theme: t } = useTheme()
  return (
    <View>
      <Text role="numeric" maxFontSizeMultiplier={1.6}>{value}</Text>
      <Text role="footnote" color={t.textSecondary}>{label}</Text>
    </View>
  )
}

/**
 * The Practice tab's hero: the picked mock as an exam ticket. The exam's big
 * acronym, its real length, then under the tear line any unfinished progress
 * and the tab's one maroon action.
 */
export function ExamTicket({ acronym, name, items, minutesLabel, unfinished, onOpen }: ExamTicketProps) {
  const { theme: t } = useTheme()
  // Once its time is up a mock can only be handed in, so it is not "resumed".
  const action = !unfinished ? 'Begin' : unfinished.expired ? 'Open' : 'Resume'
  const answered = unfinished ? `${unfinished.answered} of ${unfinished.total} answered` : ''
  const lead = unfinished
    ? [unfinished.sprint ? 'Study Sprint' : null, unfinished.expired ? 'time ran out' : null].filter(Boolean).join(', ')
    : ''
  const progress = lead ? `${lead[0]!.toUpperCase()}${lead.slice(1)}, ${answered}` : answered
  return (
    <View
      testID="practice-mock-card"
      style={{ backgroundColor: t.surface, borderRadius: radius.card, borderCurve: 'continuous', overflow: 'hidden' }}
    >
      <View style={{ padding: spacing.xl, paddingBottom: spacing.md, gap: spacing.xl }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
          <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
            <Text role="largeTitle" {...heading(3)} maxFontSizeMultiplier={1.2}>{acronym}</Text>
            {name === acronym ? null : (
              <Text role="subheadline" color={t.textSecondary} maxFontSizeMultiplier={1.8}>{name}</Text>
            )}
          </View>
          <View {...decorative}><AppIcon name="mock" size={44} play="mount" /></View>
        </View>
        <View accessible accessibilityLabel={`${items} items, ${minutesLabel}`} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xxxl, rowGap: spacing.sm }}>
          <Fact value={String(items)} label="items" />
          <Fact value={minutesLabel} label="time" />
        </View>
      </View>
      <TearLine />
      <View style={{ padding: spacing.xl, paddingTop: spacing.md, gap: spacing.lg }}>
        {unfinished ? (
          <View style={{ gap: spacing.sm }}>
            <Text role="subheadline" color={t.textSecondary} style={{ fontVariant: ['tabular-nums'] }}>{progress}</Text>
            <ProgressBar value={unfinished.answered / unfinished.total} label={`${acronym} questions answered`} />
          </View>
        ) : null}
        <Button
          label={action}
          accessibilityLabel={`${action} the ${acronym} ${unfinished?.sprint ? 'Study Sprint' : 'full mock'}`}
          size="lg"
          fullWidth
          onPress={onOpen}
        />
      </View>
    </View>
  )
}
