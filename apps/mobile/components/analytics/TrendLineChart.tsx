import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Polyline, Circle, Line } from 'react-native-svg'
import { useTheme } from '../../theme/ThemeContext'
import { spacing } from '../../theme/tokens'
import { Text } from '../ui/Text'
import { decorative } from '../ui/a11y'
import { formatWeek, trendChartLabel } from '../../utils/trendSummary'
import type { TrendPoint } from '../../services/analyticsAggregates'

/**
 * Weekly accuracy as a line, on a labelled 0 to 100% scale, with the first and
 * the latest week named by value. A week without practice breaks the line: it
 * is not a 0% week.
 */

/** Fallback drawing width before the first layout pass. */
const DEFAULT_W = 300
const CHART_H = 140
/** Room at the left for the scale, and at the right for half a value label. */
const AXIS_W = 40
const PAD_RIGHT = 20
const PAD_Y = 12
const VALUE_W = 48
/** One caption line at its largest (1.4 times). */
const LABEL_H = 22
const SCALE = [100, 50, 0]

export function TrendLineChart({ points }: { points: TrendPoint[] }) {
  const { theme: t } = useTheme()
  // Draw at the measured width so the line spans the card instead of being
  // letterboxed inside a fixed 300-wide viewBox on wide screens.
  const [CHART_W, setChartW] = useState(DEFAULT_W)

  const hasData = points.some(p => p.accuracy !== null)
  if (!hasData) {
    return (
      <View style={{ alignItems: 'center', paddingVertical: spacing.xl }}>
        <Text role="footnote" color={t.textSecondary} style={{ textAlign: 'center' }}>
          Complete a few more sessions to see your trend.
        </Text>
      </View>
    )
  }

  const usableW = CHART_W - AXIS_W - PAD_RIGHT
  const usableH = CHART_H - PAD_Y * 2
  const n = points.length

  const xFor = (i: number) => AXIS_W + (n === 1 ? usableW / 2 : (i / (n - 1)) * usableW)
  const yFor = (acc: number) => PAD_Y + usableH - (acc / 100) * usableH

  // Break the polyline at gaps (null-accuracy weeks) instead of interpolating through them.
  const segments: { x: number; y: number }[][] = []
  let current: { x: number; y: number }[] = []
  points.forEach((p, i) => {
    if (p.accuracy === null) {
      if (current.length > 0) { segments.push(current); current = [] }
      return
    }
    current.push({ x: xFor(i), y: yFor(p.accuracy) })
  })
  if (current.length > 0) segments.push(current)

  const known = points.flatMap((p, i) => (p.accuracy === null ? [] : [{ i, accuracy: p.accuracy }]))
  const firstKnown = known[0]!
  const lastKnown = known[known.length - 1]!
  const lastKnownIdx = lastKnown.i
  // Two weeks too close for both names: the latest one matters more.
  const roomForBoth = xFor(lastKnown.i) - xFor(firstKnown.i) >= VALUE_W
  const valueLabels = roomForBoth ? [firstKnown, lastKnown] : [lastKnown]
  /** Above its point, or below it when the line is near the top. */
  const labelTop = (accuracy: number) => {
    const y = yFor(accuracy)
    return y - LABEL_H - 4 >= 0 ? y - LABEL_H - 4 : y + 6
  }
  const lineColor = t.accentText

  return (
    <View style={{ gap: spacing.xs }}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={trendChartLabel(points)}
        onLayout={e => { const w = Math.round(e.nativeEvent.layout.width); if (w > 0 && w !== CHART_W) setChartW(w) }}
      >
      <Svg width="100%" height={CHART_H} viewBox={`0 0 ${CHART_W} ${CHART_H}`}>
        {SCALE.map(v => (
          <Line key={v} x1={AXIS_W} y1={yFor(v)} x2={CHART_W - PAD_RIGHT} y2={yFor(v)} stroke={t.divider} strokeWidth={1} strokeDasharray={v === 50 ? '2,3' : undefined} />
        ))}
        {segments.map((seg, si) => (
          <Polyline
            key={si}
            points={seg.map(pt => `${pt.x},${pt.y}`).join(' ')}
            fill="none"
            stroke={lineColor}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {points.map((p, i) => p.accuracy === null ? null : (
          <Circle
            key={i}
            cx={xFor(i)}
            cy={yFor(p.accuracy)}
            r={i === lastKnownIdx ? 4 : 2.5}
            fill={i === lastKnownIdx ? lineColor : t.surface}
            stroke={lineColor}
            strokeWidth={2}
          />
        ))}
      </Svg>
        {/* Text over the drawing, so it follows the phone's text size. The chart's own label says it aloud. */}
        <View {...decorative} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, pointerEvents: 'none' }}>
          {SCALE.map(v => (
            <Text key={v} role="caption" color={t.textSecondary} maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ position: 'absolute', left: 0, top: yFor(v) - 8, width: AXIS_W - 4 }}>
              {`${v}%`}
            </Text>
          ))}
          {valueLabels.map(p => (
            <Text
              key={p.i}
              role="caption"
              color={t.textPrimary}
              maxFontSizeMultiplier={1.4}
              numberOfLines={1}
              style={{
                position: 'absolute', top: labelTop(p.accuracy), left: xFor(p.i) - VALUE_W / 2, width: VALUE_W,
                textAlign: 'center', fontWeight: '600', fontVariant: ['tabular-nums'],
              }}
            >
              {`${p.accuracy}%`}
            </Text>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: AXIS_W }}>
        {points.map((p, i) => (
          <Text key={i} role="caption" color={t.textSecondary} maxFontSizeMultiplier={1.4}>
            {i === 0 || i === n - 1 ? formatWeek(p.weekStart) : ''}
          </Text>
        ))}
      </View>
    </View>
  )
}
