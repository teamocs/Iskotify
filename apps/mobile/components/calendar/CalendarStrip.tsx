/**
 * A week at a time: dots for practice days, reminders and exam dates or
 * deadlines, with a shortcut to today or to the nearest upcoming date.
 */

import { useState, useMemo } from 'react'
import { StyleSheet, View, Pressable } from 'react-native'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { ChevronLeftOutlined } from '@lineiconshq/free-icons'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing } from '../../theme/tokens'
import { dayLabel, type DayMarks } from '../../utils/dayMarks'
import { localDayIndex } from '../../utils/localDay'
import { Button } from '../ui/Button'
import { Text } from '../ui/Text'
import { decorative } from '../ui/a11y'
import { DayDots, DayLegend } from './DayDots'

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export function CalendarStrip({
  importantDays,
  practiceDays,
  reminderDays,
  onDayPress,
  onHeaderPress,
}: {
  importantDays: Set<number>
  practiceDays: Set<number>
  reminderDays: Set<number>
  onDayPress: (dayStartMs: number) => void
  onHeaderPress: () => void
}) {
  const { theme: t } = useTheme()
  const cs = useMemo(() => StyleSheet.create({
    container: { paddingVertical: spacing.sm },
    navRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginBottom: spacing.xs },
    navLeft: { flexDirection: 'row', alignItems: 'center', marginLeft: -spacing.md },
    arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    month: { minHeight: 44, justifyContent: 'center' },
    row: { flexDirection: 'row', justifyContent: 'space-between' },
    dayCol: { alignItems: 'center', gap: 3, flex: 1, minHeight: 56 },
    circle: { minWidth: 28, minHeight: 28, borderRadius: radius.capsule, alignItems: 'center', justifyContent: 'center' },
    circleToday: { backgroundColor: t.textPrimary },
    circleExam: { borderWidth: 1.5, borderColor: t.accentText },
  }), [t])

  const [weekOffset, setWeekOffset] = useState(0)

  // Local calendar day (not the UTC day): matches the practice-day buckets.
  const todayDay = localDayIndex(Date.now())
  const centerDay = todayDay + weekOffset * 7

  const days: Array<{
    dayIndex: number
    dayLetter: string
    dayNum: number
    /** Local midnight. */
    date: Date
    isToday: boolean
    marks: DayMarks
  }> = []
  for (let offset = -3; offset <= 3; offset++) {
    const dayIndex = centerDay + offset
    const date = new Date(dayIndex * 86_400_000)
    days.push({
      dayIndex,
      dayLetter: DAY_LETTERS[date.getUTCDay()] ?? 'S',
      dayNum: date.getUTCDate(),
      // The index counts UTC days; the date it names is a local one.
      date: new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
      isToday: dayIndex === todayDay,
      marks: { exam: importantDays.has(dayIndex), reminder: reminderDays.has(dayIndex), practice: practiceDays.has(dayIndex) },
    })
  }

  // Month label — "May 2026" or "May – Jun 2026" when window spans two months
  const firstDate = new Date((centerDay - 3) * 86_400_000)
  const lastDate  = new Date((centerDay + 3) * 86_400_000)
  const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })
  const monthLabel =
    fmt(firstDate) === fmt(lastDate)
      ? `${fmt(firstDate)} ${lastDate.getUTCFullYear()}`
      : `${fmt(firstDate)} – ${fmt(lastDate)} ${lastDate.getUTCFullYear()}`

  // Nearest future exam/deadline
  const futureDays = [...importantDays].filter(d => d > todayDay).sort((a, b) => a - b)
  const nearestExamDay = futureDays[0] ?? null
  const examWeekOffset =
    nearestExamDay != null ? Math.round((nearestExamDay - todayDay) / 7) : null

  const showToday    = weekOffset !== 0
  const showNextExam = weekOffset === 0 && nearestExamDay != null

  return (
    <View style={cs.container}>
      {/* Navigation row */}
      <View style={cs.navRow}>
        <View style={cs.navLeft}>
          <Pressable
            onPress={() => setWeekOffset(w => w - 1)}
            accessibilityRole="button"
            accessibilityLabel="Previous week"
            style={({ pressed }) => [cs.arrow, pressed && { opacity: 0.7 }]}
          >
            <View {...decorative}>
              <Lineicons icon={ChevronLeftOutlined} size={18} color={t.textSecondary} />
            </View>
          </Pressable>
          <Pressable onPress={onHeaderPress} accessibilityRole="button" accessibilityLabel={`${monthLabel}. Open full month calendar`} style={cs.month}>
            <Text role="subheadline" maxFontSizeMultiplier={1.4} style={{ fontWeight: '700', minWidth: 90, textAlign: 'center' }}>{monthLabel}</Text>
          </Pressable>
          <Pressable
            onPress={() => setWeekOffset(w => w + 1)}
            accessibilityRole="button"
            accessibilityLabel="Next week"
            style={({ pressed }) => [cs.arrow, pressed && { opacity: 0.7 }]}
          >
            <View {...decorative} style={{ transform: [{ scaleX: -1 }] }}>
              <Lineicons icon={ChevronLeftOutlined} size={18} color={t.textSecondary} />
            </View>
          </Pressable>
        </View>

        <View style={{ marginLeft: 'auto' }}>
          {showToday ? (
            <Button size="sm" variant="ghost" label="Today" onPress={() => setWeekOffset(0)} />
          ) : showNextExam && examWeekOffset ? (
            <Button
              size="sm"
              variant="ghost"
              label="Next date"
              accessibilityLabel="Next date. Go to your next exam or deadline"
              onPress={() => setWeekOffset(examWeekOffset)}
            />
          ) : null}
        </View>
      </View>

      {/* Days row */}
      <View style={cs.row}>
        {days.map(d => (
          <Pressable
            key={d.dayIndex}
            style={cs.dayCol}
            onPress={() => onDayPress(d.date.getTime())}
            accessibilityRole="button"
            accessibilityLabel={dayLabel(d.date, d.isToday, d.marks)}
          >
            <Text role="caption" color={d.isToday ? t.accentText : t.textTertiary} maxFontSizeMultiplier={1.4} style={{ fontWeight: '600' }}>
              {d.dayLetter}
            </Text>
            <View style={[
              cs.circle,
              d.isToday && cs.circleToday,
              d.marks.exam && !d.isToday && cs.circleExam,
            ]}>
              <Text role="caption" color={d.isToday ? t.bg : t.textSecondary} maxFontSizeMultiplier={1.4} style={{ fontWeight: '700' }}>
                {String(d.dayNum)}
              </Text>
            </View>
            <DayDots marks={d.marks} />
          </Pressable>
        ))}
      </View>
      <DayLegend />
    </View>
  )
}
