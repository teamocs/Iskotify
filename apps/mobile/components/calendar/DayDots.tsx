import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { spacing } from '../../theme/tokens'
import { DAY_MARK_KINDS, type DayMarks } from '../../utils/dayMarks'
import { Text } from '../ui/Text'
import { decorative } from '../ui/a11y'

function Dot({ kind }: { kind: (typeof DAY_MARK_KINDS)[number] }) {
  const { theme: t } = useTheme()
  return <View testID={`day-dot-${kind.key}`} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: t[kind.color] }} />
}

/** One dot per kind of mark; the row keeps its height when the day has none. */
export function DayDots({ marks }: { marks: DayMarks }) {
  return (
    <View {...decorative} style={{ flexDirection: 'row', justifyContent: 'center', gap: 2, height: 5 }}>
      {DAY_MARK_KINDS.map(k => (marks[k.key] ? <Dot key={k.key} kind={k} /> : null))}
    </View>
  )
}

/** What each dot means. */
export function DayLegend() {
  const { theme: t } = useTheme()
  return (
    <View testID="calendar-legend" style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs, marginTop: spacing.md }}>
      {DAY_MARK_KINDS.map(k => (
        <View key={k.key} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
          <View {...decorative}><Dot kind={k} /></View>
          <Text role="caption" color={t.textSecondary}>{k.label}</Text>
        </View>
      ))}
    </View>
  )
}
