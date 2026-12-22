import { memo } from 'react'
import { View, Text, Pressable } from 'react-native'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { Flag1Solid, Locked1Outlined } from '@lineiconshq/free-icons'
import { useTheme } from '../../theme/ThemeContext'
import { weight, radius, spacing, iosTextStyle } from '../../theme/tokens'
import { decorative, focusRing, type WebPressableState } from '../ui/a11y'

interface Props {
  total: number
  currentIdx: number
  answeredIdxs: Set<number>
  markedIdxs?: ReadonlySet<number>
  /** Questions before this index sit in an expired section and can't be revisited. */
  floorIdx?: number
  /** Questions at or after this index sit in a later, not-yet-open section and can't be opened. */
  ceilIdx?: number
  onPressCell: (idx: number) => void
}

/** Cell edge: clears the 44pt floor; 4 across fits a 280 side panel with gaps. */
export const CELL = 48

/**
 * The question overview shared by the review sheet and the desktop side panel.
 * State never rides on colour alone:
 * - answered → filled tint AND a small bar under the number;
 * - marked   → a drawn flag in the corner;
 * - current  → a 2pt ring, and ", current question" in the name (aria-selected
 *   is invalid on a button, so browser screen readers would ignore it);
 * and every cell's name spells its state out ("Question 5, unanswered, marked for review").
 */
export const QuestionGrid = memo(function QuestionGrid({
  total, currentIdx, answeredIdxs, markedIdxs, floorIdx = 0, ceilIdx, onPressCell,
}: Props) {
  const { theme: t } = useTheme()
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {Array.from({ length: total }, (_, i) => {
        const answered = answeredIdxs.has(i)
        const marked = !!markedIdxs?.has(i)
        const current = i === currentIdx
        const locked = i < floorIdx || (ceilIdx !== undefined && i >= ceilIdx)
        const label = `Question ${i + 1}, ${answered ? 'answered' : 'unanswered'}${marked ? ', marked for review' : ''}${current ? ', current question' : ''}${locked ? ', locked until you finish this section' : ''}`
        return (
          <Pressable
            key={i}
            onPress={() => onPressCell(i)}
            disabled={locked}
            accessibilityRole="button"
            accessibilityLabel={label}
            aria-disabled={locked}
            style={(state) => {
              const { pressed, focused } = state as WebPressableState
              return [
                {
                  minWidth: CELL, minHeight: CELL, paddingHorizontal: spacing.xs,
                  borderRadius: radius.chip, borderCurve: 'continuous',
                  alignItems: 'center', justifyContent: 'center',
                  borderWidth: current ? 2 : 1,
                  borderColor: current ? t.focusRing : answered ? t.accentBorder : t.border,
                  backgroundColor: pressed ? t.surface2 : answered ? t.accentSurface : t.surface,
                  opacity: locked ? 0.45 : 1,
                },
                focusRing(t.focusRing, focused),
              ]
            }}
          >
            <Text
              style={[{ ...iosTextStyle('footnote', answered ? t.accentText : t.textSecondary), ...weight('600') }, answered ? weight('600') : null]}
              maxFontSizeMultiplier={1.3}
            >
              {i + 1}
            </Text>
            {answered ? (
              <View
                testID="qgrid-answered-mark"
                {...decorative}
                style={{ position: 'absolute', bottom: 6, width: 14, height: 3, borderRadius: radius.capsule, backgroundColor: t.accentText }}
              />
            ) : null}
            {locked ? (
              <View testID="qgrid-lock-mark" {...decorative} style={{ position: 'absolute', bottom: 3, right: 3 }}>
                <Lineicons icon={Locked1Outlined} size={12} color={t.textSecondary} />
              </View>
            ) : null}
            {marked ? (
              <View {...decorative} style={{ position: 'absolute', top: 3, right: 3 }}>
                <Lineicons icon={Flag1Solid} size={12} color={t.warningStrong} />
              </View>
            ) : null}
          </Pressable>
        )
      })}
    </View>
  )
})
