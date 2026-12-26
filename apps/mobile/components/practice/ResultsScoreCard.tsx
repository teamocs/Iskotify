import { View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing } from '../../theme/tokens'
import { useCountIn } from '../../hooks/useCountIn'
import type { SubtestRow } from '../../utils/subtestBreakdown'
import { Text } from '../ui/Text'
import { ringArcs } from './sectionRing'

interface ResultsScoreCardProps {
  pct: number
  correct: number
  /** Questions that count (the ones the student reached). */
  total: number
  /** Answered but not correct. Shown in the Correct / Wrong / Skipped strip when given. */
  wrong?: number
  /** Reached but left blank. */
  skipped?: number
  /**
   * A calm, factual headline ("Up 9 points since last week"). Pass one only
   * when real data supports it; there is no default line.
   */
  headline?: string | null
  /** The same score by section, in page order: two or more split the ring. */
  sections?: readonly SubtestRow[]
}

const RING = 200
const STROKE = 14
const GAP = 6

/** The ring filling while the percent counts up to it, once. The spoken label is the real score from the start. */
function ScoreRing({ pct, correct, total, sections }: { pct: number; correct: number; total: number; sections: readonly SubtestRow[] }) {
  const { theme: t } = useTheme()
  const shown = useCountIn()
  const r = (RING - STROKE) / 2
  const circumference = 2 * Math.PI * r
  const split = sections.length > 1
  const arcs = split
    ? ringArcs(sections, circumference, GAP)
    : [{ startDeg: 0, length: circumference, filled: (circumference * pct) / 100 }]
  const spoken = `Score: ${pct}%, ${correct} of ${total} correct`
  const arc = (key: string, startDeg: number, length: number, stroke: string) => (
    <Circle
      key={key}
      cx={RING / 2}
      cy={RING / 2}
      r={r}
      stroke={stroke}
      strokeWidth={STROKE}
      strokeDasharray={`${length} ${circumference}`}
      strokeLinecap={split ? 'butt' : 'round'}
      fill="none"
      rotation={startDeg - 90}
      origin={`${RING / 2}, ${RING / 2}`}
    />
  )
  return (
    <View
      accessible
      accessibilityRole="image"
      role="img"
      accessibilityLabel={split ? `${spoken}. ${sections.map(s => `${s.name}: ${s.correct} of ${s.total}`).join(', ')}` : spoken}
      style={{ minWidth: RING, minHeight: RING, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={RING} height={RING} style={{ position: 'absolute' }}>
        {arcs.map((a, i) => arc(`track-${i}`, a.startDeg, a.length, t.surface2))}
        {/* A zero-length arc would still draw its round end. */}
        {arcs.map((a, i) => (a.filled * shown > 0 ? arc(`fill-${i}`, a.startDeg, a.filled * shown, t.accent) : null))}
      </Svg>
      <Text role="largeTitle" style={{ fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.4}>{Math.round(pct * shown)}%</Text>
      <Text role="subheadline" color={t.textSecondary} style={{ fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.4}>
        {correct} of {total}
      </Text>
    </View>
  )
}

/**
 * The results score (Fix 3 exam safety). One neutral card whatever the score:
 * a ring in one accent, split by section (an image named "Score: 72%, 18 of 25
 * correct", then each section's count), the percent in largeTitle tabular
 * figures, "N of M", an optional factual headline and Correct / Wrong / Skipped. Never a verdict,
 * band, percentile or cut-off, and never a pass/fail colour.
 */
export function ResultsScoreCard({ pct, correct, total, wrong, skipped, headline, sections = [] }: ResultsScoreCardProps) {
  const { theme: t } = useTheme()
  const clamped = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0))
  const strip = wrong !== undefined || skipped !== undefined
    ? [
        { label: 'Correct', value: correct },
        { label: 'Wrong', value: wrong ?? 0 },
        { label: 'Skipped', value: skipped ?? 0 },
      ]
    : null

  return (
    <View
      testID="results-score-card"
      style={{
        // Always the same neutral surface — no success/danger tint keyed off score.
        backgroundColor: t.surface,
        borderRadius: radius.card,
        borderCurve: 'continuous',
        paddingVertical: spacing.xxl,
        paddingHorizontal: spacing.xl,
        alignItems: 'center',
        gap: spacing.lg,
      }}
    >
      <ScoreRing pct={clamped} correct={correct} total={total} sections={sections} />
      {headline ? (
        <Text role="headline" style={{ textAlign: 'center' }} maxFontSizeMultiplier={1.6}>{headline}</Text>
      ) : null}
      {strip ? (
        <View testID="results-strip" style={{ flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'stretch', gap: spacing.md }}>
          {strip.map(s => (
            <View
              key={s.label}
              accessible
              accessibilityLabel={`${s.label}: ${s.value}`}
              style={{
                flexGrow: 1, alignItems: 'center', gap: 2,
              }}
            >
              <Text role="title3" style={{ fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.6}>{s.value}</Text>
              <Text role="footnote" color={t.textSecondary} maxFontSizeMultiplier={1.6}>{s.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}
