import { View, useWindowDimensions } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing } from '../../theme/tokens'
import { AppIcon } from '../icons/AppIcon'
import { Card } from '../ui/Card'
import { Text } from '../ui/Text'
import { decorative } from '../ui/a11y'
import type { WeeklyBar } from '../../hooks/useAnalytics'

/** "Active 2 of the last 7 days: Mon, Fri": what the seven dots show, in words. */
export function activeDaysLabel(week: WeeklyBar[]): string {
  const active = week.filter(d => d.sessionCount > 0).map(d => d.dayLabel)
  const count = `Active ${active.length} of the last ${week.length} days`
  return active.length > 0 ? `${count}: ${active.join(', ')}` : count
}

/** Side by side at normal text; the basis grows with the text size, so large text stacks the tiles. */
const TILE_BASIS = 120

interface TileProps {
  /** The whole tile as one phrase for screen readers. */
  spoken: string
  /** What is drawn above the number: an icon, or the week's dots (then the tile is a labelled image). */
  mark: React.ReactNode
  drawing?: boolean
  value: number
  label: string
}

function Tile({ spoken, mark, drawing, value, label }: TileProps) {
  const { theme: t } = useTheme()
  const { fontScale } = useWindowDimensions()
  return (
    <Card
      testID="habit-tile"
      accessible
      accessibilityRole={drawing ? 'image' : undefined}
      accessibilityLabel={spoken}
      style={{ borderWidth: 0, flexGrow: 1, flexBasis: TILE_BASIS * Math.min(Math.max(fontScale, 1), 2), gap: spacing.sm }}
    >
      <View {...decorative} style={{ minHeight: 28, justifyContent: 'center', alignItems: 'flex-start' }}>{mark}</View>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.xs }}>
          <Text role="numeric" maxFontSizeMultiplier={1.5}>{value}</Text>
          <Text role="subheadline">{value === 1 ? 'day' : 'days'}</Text>
        </View>
        <Text role="footnote" color={t.textSecondary}>{label}</Text>
      </View>
    </Card>
  )
}

/** The last seven days, today last: a filled dot is a day with practice, a hollow one is not. */
function WeekDots({ week }: { week: WeeklyBar[] }) {
  const { theme: t } = useTheme()
  return (
    <View style={{ flexDirection: 'row', gap: spacing.xs + 1 }}>
      {week.map((d, i) => {
        const active = d.sessionCount > 0
        return (
          <View
            key={`${d.dayLabel}-${i}`}
            testID={active ? 'week-dot-active' : 'week-dot'}
            style={{
              width: 10, height: 10, borderRadius: radius.capsule, borderWidth: 1.5,
              borderColor: active ? t.accent : t.inputBorder, backgroundColor: active ? t.accent : 'transparent',
            }}
          />
        )
      })}
    </View>
  )
}

interface Props {
  streak: number
  week: WeeklyBar[]
  /** The numbers are filtered to one exam. The streak never is, so its label says so. */
  filtered: boolean
}

/** The study habit in two real counts: the day streak and the days practised in the last seven. */
export function HabitTiles({ streak, week, filtered }: Props) {
  const streakLabel = filtered ? 'Day streak (all exams)' : 'Day streak'
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
      <Tile
        spoken={`${streakLabel}: ${streak} ${streak === 1 ? 'day' : 'days'}`}
        mark={<AppIcon name="streak" size={28} play="mount" />}
        value={streak}
        label={streakLabel}
      />
      <Tile
        spoken={activeDaysLabel(week)}
        mark={<WeekDots week={week} />}
        drawing
        value={week.filter(d => d.sessionCount > 0).length}
        label="Active, last 7 days"
      />
    </View>
  )
}
