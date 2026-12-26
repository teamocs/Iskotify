import { View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { useTheme } from '../../theme/ThemeContext'
import { spacing } from '../../theme/tokens'
import { titleParts } from '../../utils/listingTitle'
import { Card } from '../ui/Card'
import { Text } from '../ui/Text'
import { heading } from '../ui/a11y'

/** The ring's outer size (pt): the fewer exams in focus, the larger each one is drawn. */
function ringSize(count: number): number {
  return count === 1 ? 152 : count === 2 ? 108 : 88
}

export interface ExamReadinessItem {
  slug: string
  title: string
  /** Practice accuracy 0–100, or null before any practice. */
  pct: number | null
}

/** "UPCAT 2026, 72% practice accuracy" / "UPCAT 2026, no practice yet". */
export function examRingLabel({ title, pct }: ExamReadinessItem): string {
  return pct == null ? `${title}, no practice yet` : `${title}, ${pct}% practice accuracy`
}

/** One ring: the percent in tabular figures inside, the exam name under it. */
function ExamRing({ item, size }: { item: ExamReadinessItem; size: number }) {
  const { theme: t } = useTheme()
  const stroke = Math.round(size / 11)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const progress = item.pct == null ? 0 : Math.max(0, Math.min(100, item.pct)) / 100
  return (
    <View
      testID="exam-ring"
      accessible
      accessibilityRole="image"
      accessibilityLabel={examRingLabel(item)}
      style={{ alignItems: 'center', gap: spacing.sm, width: size + spacing.sm }}
    >
      <View testID="exam-ring-drawing" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.surface2} strokeWidth={stroke} fill="none" />
          {progress > 0 ? (
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={t.accent}
              strokeWidth={stroke}
              strokeDasharray={`${c} ${c}`}
              strokeDashoffset={c * (1 - progress)}
              strokeLinecap="round"
              fill="none"
              rotation={-90}
              origin={`${size / 2}, ${size / 2}`}
            />
          ) : null}
        </Svg>
        <Text
          role={size > 120 ? 'numericLg' : size > 100 ? 'title1' : 'numeric'}
          color={item.pct == null ? t.textSecondary : t.textPrimary}
          maxFontSizeMultiplier={1.2}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {item.pct == null ? '–' : `${item.pct}%`}
        </Text>
      </View>
      <Text role={size > 100 ? 'headline' : 'subheadline'} numberOfLines={3} style={{ textAlign: 'center' }}>
        {titleParts(item.title).lead}
      </Text>
    </View>
  )
}

/**
 * Exam readiness, the largest thing on Progress: one ring per exam in focus,
 * with its practice accuracy and name. Numbers only — no pace, no status word, no verdict (owner, 2026-10-13:
 * pace stays hidden until there is real data behind it).
 */
export function ExamReadinessCard({ items }: { items: ExamReadinessItem[] }) {
  const { theme: t } = useTheme()
  return (
    <Card testID="exam-readiness-card" elevated>
      <View style={{ gap: spacing.xl, paddingVertical: spacing.xs }}>
        <View style={{ gap: 2 }}>
          <Text role="headline" {...heading(2)}>Exam readiness</Text>
          <Text role="footnote" color={t.textSecondary}>Practice accuracy</Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: spacing.sm, rowGap: spacing.lg }}>
          {items.map(item => <ExamRing key={item.slug} item={item} size={ringSize(items.length)} />)}
        </View>
      </View>
    </Card>
  )
}
