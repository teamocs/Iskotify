import { View, Text, Pressable, ScrollView, Platform } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTheme } from '../../theme/ThemeContext'
import { weight, radius, spacing, iosTextStyle } from '../../theme/tokens'
import { useBreakpoint, pagePadding } from '../../hooks/useBreakpoint'
import { QuestionFigure } from '../practice/QuestionFigure'
import { Button } from '../ui/Button'
import { CheerKuya } from '../story/SyncKuya'
import { ProgressBar } from '../ui/ProgressBar'
import { decorative, focusRing, heading, type WebPressableState, spaceToPress } from '../ui/a11y'
import type { PreAssessQuestion } from '../../data/preAssessment'

const LETTERS = ['A', 'B', 'C', 'D'] as const

/**
 * One quick-check question. An option is picked, then Next confirms it, so a
 * mis-tap costs nothing (no right/wrong reveal here: this is a starting point,
 * not a test). The options are a radio group named "Option A, <text>".
 */
export function QuestionView({ q, index, total, picked, onPick }: {
  q: PreAssessQuestion
  index: number
  total: number
  picked: number | null
  onPick: (optionIdx: number) => void
}) {
  const { theme: t } = useTheme()
  return (
    <View style={{ gap: spacing.lg }}>
      <Text style={{ ...iosTextStyle('footnote', t.textSecondary), ...weight('600') }} maxFontSizeMultiplier={1.6}>
        {`${q.subject} · Question ${index + 1} of ${total}`}
      </Text>
      <View
        style={{
          backgroundColor: t.surface, borderWidth: 1, borderColor: t.border,
          borderRadius: radius.card, borderCurve: 'continuous', padding: spacing.xl,
        }}
      >
        <Text {...heading(2)} style={iosTextStyle('title3', t.textPrimary)} maxFontSizeMultiplier={2}>{q.stem}</Text>
      </View>
      <QuestionFigure imageUrl={q.imageUrl} imageAlt={q.imageAlt} imageWidth={q.imageWidth} imageHeight={q.imageHeight} />
      <View accessibilityRole="radiogroup" accessibilityLabel="Your answer" style={{ gap: spacing.sm }}>
        {q.options.map((opt, i) => {
          const on = picked === i
          return (
            <Pressable
              key={`${q.id}-${i}`}
              onPress={() => onPick(i)}
              {...spaceToPress(() => onPick(i))}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={`Option ${LETTERS[i]}, ${opt}`}
              style={(state) => {
                const { pressed, hovered, focused } = state as WebPressableState
                return [{
                  minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.md,
                  // The border thickens inwards, so nothing shifts on a pick.
                  paddingVertical: spacing.md - (on ? 1 : 0), paddingHorizontal: spacing.lg - (on ? 1 : 0),
                  borderRadius: radius.group, borderCurve: 'continuous', borderWidth: on ? 2 : 1,
                  borderColor: on ? t.accent : t.inputBorder,
                  backgroundColor: on ? t.accentSurface : pressed ? t.surface2 : hovered ? t.surfaceSubtle : t.surface,
                }, focusRing(t.focusRing, focused)]
              }}
            >
              <View
                {...decorative}
                style={{
                  width: 32, minHeight: 32, borderRadius: radius.chip, flexShrink: 0,
                  backgroundColor: on ? t.accent : t.accentSurface, alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Text style={iosTextStyle('headline', on ? t.textInverse : t.accentText)}>{LETTERS[i]}</Text>
              </View>
              <Text style={[iosTextStyle('body', t.textPrimary), { flex: 1 }]} maxFontSizeMultiplier={2}>{opt}</Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

interface SubjectScore { sub: string; correct: number; total: number }

/**
 * The peak-end moment after the quick check. Deliberately neutral: a starting
 * point per subject with an accent bar, never a pass/fail colour or verdict
 * (PRODUCT.md: no pass/fail language).
 */
export function ResultsView({ correct, total, bySubject, focusTitles, onStart }: {
  correct: number
  total: number
  bySubject: SubjectScore[]
  focusTitles: string[]
  onStart: () => void
}) {
  const { theme: t } = useTheme()
  const bp = useBreakpoint()
  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: t.bg, paddingTop: Platform.OS === 'web' ? spacing.md : 0 }}>
      <ScrollView contentContainerStyle={{ paddingVertical: spacing.xxl }}>
        <View style={{ width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: pagePadding(bp), gap: spacing.xl }}>
          <CheerKuya />
          <View style={{ gap: spacing.sm }}>
            <Text style={{ ...iosTextStyle('footnote', t.accentText), ...weight('600') }}>All done</Text>
            <Text {...heading(1)} style={iosTextStyle('largeTitle', t.textPrimary)} maxFontSizeMultiplier={1.6}>Your starting point</Text>
            <Text style={iosTextStyle('body', t.textSecondary)} maxFontSizeMultiplier={2}>
              {`You got ${correct} of ${total} right. This isn't a grade — it shows where to begin, and your study plan starts here.`}
            </Text>
          </View>

          <View style={{ gap: spacing.md }}>
            {bySubject.filter(s => s.total > 0).map(({ sub, correct: c, total: n }) => (
              <View
                key={sub}
                style={{
                  backgroundColor: t.surface, borderWidth: 1, borderColor: t.border,
                  borderRadius: radius.group, borderCurve: 'continuous', padding: spacing.lg, gap: spacing.sm,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
                  <Text {...heading(2)} style={[iosTextStyle('headline', t.textPrimary), { flex: 1 }]}>{sub}</Text>
                  <Text style={[{ ...iosTextStyle('footnote', t.textSecondary), ...weight('600') }, { ...weight('600'), fontVariant: ['tabular-nums'] }]}>
                    {`${c} of ${n}`}
                  </Text>
                </View>
                <ProgressBar value={n > 0 ? c / n : 0} label={`${sub}: ${c} of ${n} right`} />
              </View>
            ))}
          </View>

          {focusTitles.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <Text {...heading(2)} style={iosTextStyle('headline', t.textPrimary)}>Your focus list</Text>
              {focusTitles.map(title => (
                <Text key={title} style={iosTextStyle('body', t.textSecondary)} maxFontSizeMultiplier={2}>{title}</Text>
              ))}
            </View>
          ) : null}

          <Button label="Start studying" onPress={onStart} size="lg" fullWidth />
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}
