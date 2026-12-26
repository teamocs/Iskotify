import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing, weight } from '../../theme/tokens'
import { Text } from '../ui/Text'
import { decorative } from '../ui/a11y'
import { daysUntilDate, tileYear } from './exploreModel'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** The local day of a timestamp or an ISO yyyy-mm-dd date. */
function toDate(date: number | string): Date {
  if (typeof date === 'number') return new Date(date)
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

/**
 * A small calendar leaf: the month over a tabular day number, 44pt wide, and
 * the year when the day alone would mislead. A day that has passed is neutral.
 * Decorative: the row it leads names the exact date in words.
 */
export function DateTile({ date, testID = 'date-tile' }: { date: number | string; testID?: string }) {
  const { theme: t } = useTheme()
  const day = toDate(date)
  const year = tileYear(day.getTime())
  const past = (daysUntilDate(day.getTime()) ?? 0) < 0
  return (
    <View
      testID={testID}
      {...decorative}
      style={{
        width: 44, minHeight: 48, borderRadius: radius.field, borderCurve: 'continuous',
        backgroundColor: past ? t.surface2 : t.accentSurface,
        alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xs,
      }}
    >
      <Text role="caption" color={past ? t.textSecondary : t.accentText} chrome style={[weight('600'), { textTransform: 'uppercase' }]}>
        {MONTHS[day.getMonth()]}
      </Text>
      <Text role="title3" chrome color={past ? t.textSecondary : undefined} style={{ fontVariant: ['tabular-nums'] }}>{String(day.getDate())}</Text>
      {year ? <Text role="caption" color={t.textSecondary} chrome style={{ fontVariant: ['tabular-nums'] }}>{String(year)}</Text> : null}
    </View>
  )
}
