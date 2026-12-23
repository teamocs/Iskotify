import { useEffect, useMemo, useState } from 'react'
import { AccessibilityInfo, View, ScrollView, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { XmarkOutlined } from '@lineiconshq/free-icons'
import { useTheme } from '../../theme/ThemeContext'
import { motion, radius, spacing, type Theme } from '../../theme/tokens'
import { usePlatformCapabilities } from '../../hooks/usePlatformCapabilities'
import { useBreakpoint, pagePadding, contentMaxWidth } from '../../hooks/useBreakpoint'
import { useReviewRun, type GradedCard } from '../../hooks/useReviewRun'
import { GRADES, formatIntervalDays, previewIntervals, type Grade } from '../../utils/srs'
import { GlassIconButton } from '../navigation/GlassIconButton'
import { Text } from '../ui/Text'
import { Button } from '../ui/Button'
import { ProgressBar } from '../ui/ProgressBar'
import { Screen } from '../ui/Screen'
import { EmptyState } from '../ui/EmptyState'
import { FadeIn } from '../ui/FadeIn'
import { PressableScale } from '../ui/Pressable'
import { WebTopSpacer } from '../ui/WebTopSpacer'
import { decorative, focusRing, heading } from '../ui/a11y'
import { QuestionFigure } from './QuestionFigure'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface StackCard {
  id: string
  question: string
  /** The flashcards.answer text, shown after "Show answer" ('' = none saved yet). */
  answer: string
  explanation?: string | null
  imageUrl?: string | null
  imageAlt?: string | null
  imageWidth?: number | null
  imageHeight?: number | null
}

export interface FlashcardStackProps {
  title: string
  cards: StackCard[]
  /** The launching deckId, or the '__due__' sentinel for the due queue. */
  deckId: string
  onExit: () => void
}

// ── Constants ─────────────────────────────────────────────────────────────────

/** The two cards under the top card: scale and how far each sits lower. */
export const STACK_DEPTH = [
  { scale: 0.94, offset: 10 },
  { scale: 0.88, offset: 20 },
] as const

/** Spoken and visible grade names. */
export const GRADE_LABEL: Record<Grade, string> = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' }

const GRADE_TONE: Record<Grade, { bg: keyof Theme; fg: keyof Theme }> = {
  again: { bg: 'dangerSurface', fg: 'dangerStrong' },
  hard: { bg: 'warningSurface', fg: 'warningStrong' },
  good: { bg: 'accentSurface', fg: 'accentText' },
  easy: { bg: 'successSurface', fg: 'successStrong' },
}

/** Shown (and announced) for a card whose row has no answer text yet. */
export const NO_ANSWER = 'No answer saved yet'

/** Same floor as Button size md, so the four grades line up. */
const GRADE_MIN_HEIGHT = 48

// ── Helpers ───────────────────────────────────────────────────────────────────

type CardRowLike = Omit<StackCard, 'id' | 'answer'> & { id: string; answer: string | null }

/**
 * toStackCards — the stack's cards for a served question set, in its order,
 * with each card's own answer/explanation/figure from its flashcards row. A
 * question without a row is left out. A row with no answer text is KEPT and
 * shows "No answer saved yet": dropping it would leave it due forever (it
 * would count on Today but never be served), so the student can still grade
 * it and move it on.
 */
export function toStackCards(served: { id?: string }[], rows: CardRowLike[]): StackCard[] {
  const byId = new Map(rows.map(r => [r.id, r]))
  const out: StackCard[] = []
  for (const q of served) {
    const row = q.id != null ? byId.get(q.id) : undefined
    if (!row) continue
    out.push({
      id: row.id,
      question: row.question,
      answer: row.answer?.trim() ?? '',
      explanation: row.explanation ?? null,
      imageUrl: row.imageUrl ?? null,
      imageAlt: row.imageAlt ?? null,
      imageWidth: row.imageWidth ?? null,
      imageHeight: row.imageHeight ?? null,
    })
  }
  return out
}

// ── Component ─────────────────────────────────────────────────────────────────

/**
 * FlashcardStack — the self-graded review (iOS redesign P4) used by the due
 * queue and a deck's "Due today" mode. A card stack with depth; the top card
 * shows the question, "Show answer" flips it to the answer, and the student
 * grades their own recall (Again / Hard / Good / Easy), each grade naming the
 * interval it schedules from the card's real flashcard_srs state.
 *
 * One primary action at a time: Show answer, then Good, then Done.
 *
 * A card graded Again comes back a few cards later, and the last grade can be
 * undone (hooks/useReviewRun, which also saves the run). No question_attempts
 * rows: there is no option pick to record.
 */
export function FlashcardStack({ title, cards, deckId, onExit }: FlashcardStackProps) {
  const { theme: t } = useTheme()
  const { reduceMotion } = usePlatformCapabilities()
  const bp = useBreakpoint()

  const ids = useMemo(() => cards.map(c => c.id), [cards])
  const run = useReviewRun(ids, deckId)
  const { index } = run
  const card = cards.find(c => c.id === run.currentId)

  const [revealed, setRevealed] = useState(false)
  // The grade whose card is on its way out; null after an undo.
  const [leaving, setLeaving] = useState<Grade | null>(null)

  // ── Motion: flip on reveal, rise from the stack on advance ─────────────────
  const flip = useSharedValue(0)   // rotateY degrees
  const rise = useSharedValue(1)   // 0 = at depth 1, 1 = on top
  const fade = useSharedValue(1)   // Reduce Motion crossfade

  const topStyle = useAnimatedStyle(() => {
    const depth = STACK_DEPTH[0]
    return {
      opacity: fade.value,
      transform: [
        { perspective: 1000 },
        { translateY: depth.offset * (1 - rise.value) },
        { scale: depth.scale + (1 - depth.scale) * rise.value },
        { rotateY: `${flip.value}deg` },
      ],
    }
  })

  function crossfade() {
    fade.value = 0
    fade.value = withTiming(1, { duration: motion.duration.reduced })
  }

  function animateReveal() {
    if (reduceMotion) { crossfade(); return }
    flip.value = 90
    flip.value = withSpring(0, motion.spring.smooth)
  }

  function animateAdvance() {
    flip.value = 0
    if (reduceMotion) { rise.value = 1; crossfade(); return }
    rise.value = 0
    rise.value = withSpring(1, motion.spring.smooth)
  }

  function reveal() {
    if (revealed) return
    setRevealed(true)
    animateReveal()
    // M2: iOS VoiceOver ignores accessibilityLiveRegion, so say the answer.
    if (card) AccessibilityInfo.announceForAccessibility(`Answer: ${card.answer || NO_ANSWER}`)
  }

  function grade(g: Grade) {
    if (!card || !revealed) return
    run.grade(g)
    setLeaving(g)
    setRevealed(false)
    animateAdvance()
  }

  // The card comes back with its answer showing: it only needs a new grade.
  function undo() {
    run.undo()
    setLeaving(null)
    setRevealed(true)
    animateAdvance()
    AccessibilityInfo.announceForAccessibility('Grade undone. Choose again.')
  }

  function exit() {
    run.saveAndLeave()
    onExit()
  }

  // Nothing to show (e.g. every served card vanished): say so honestly,
  // never "Review done · You reviewed 0 cards".
  if (cards.length === 0) {
    return (
      <Screen>
        <EmptyState
          title="Nothing to review"
          body="There are no cards to review here right now."
          actionLabel="Go back"
          onAction={onExit}
        />
      </Screen>
    )
  }

  // ── Summary ────────────────────────────────────────────────────────────────
  if (run.done || !card) return <StackSummary graded={run.graded} onDone={onExit} />

  const remaining = run.total - index - 1
  const intervals = run.currentState !== undefined ? previewIntervals(run.currentState, Date.now()) : null
  const lastGrade = run.graded[index - 1]?.grade
  const cameBack = run.graded.some(g => g.id === card.id)
  const column = {
    width: '100%' as const,
    maxWidth: contentMaxWidth('reading'),
    alignSelf: 'center' as const,
    paddingHorizontal: pagePadding(bp),
  }
  const cardShape = {
    borderRadius: radius.sheet,
    borderCurve: 'continuous' as const,
    backgroundColor: t.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: t.border,
  }
  const stackPad = STACK_DEPTH[STACK_DEPTH.length - 1]!.offset

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <WebTopSpacer />

      {/* Header: exit · title · Card N of M, thin progress underneath */}
      <View style={{ backgroundColor: t.bg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
          <GlassIconButton icon={XmarkOutlined} accessibilityLabel="Exit review" onPress={exit} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text role="headline" chrome numberOfLines={1}>{title}</Text>
            <Text role="footnote" chrome color={t.textSecondary} style={{ fontVariant: ['tabular-nums'] }}>
              {`Card ${index + 1} of ${run.total}${cameBack ? ' · Another look' : ''}`}
            </Text>
          </View>
          {run.canUndo && lastGrade ? (
            <Button
              label="Undo"
              accessibilityLabel={`Undo ${GRADE_LABEL[lastGrade]}`}
              accessibilityHint="Brings the last card back to grade again"
              variant="ghost"
              size="sm"
              onPress={undo}
            />
          ) : null}
        </View>
        <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
          <ProgressBar value={index / run.total} label={`Reviewed ${index} of ${run.total}`} height={4} />
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: spacing.xl, paddingBottom: spacing.xl }}
        showsVerticalScrollIndicator={false}
      >
        <View style={column}>
          <View style={{ paddingBottom: stackPad }}>
            {/* Depth: the next two cards, drawn first so they sit underneath */}
            {STACK_DEPTH.slice(0, Math.max(0, remaining))
              .map((d, i) => ({ scale: d.scale as number, offset: d.offset as number, n: i + 1 }))
              .reverse()
              .map(d => (
                <View
                  key={d.n}
                  testID={`stack-depth-${d.n}`}
                  {...decorative}
                  style={[
                    cardShape,
                    {
                      position: 'absolute', top: 0, left: 0, right: 0, bottom: stackPad,
                      transformOrigin: 'bottom',
                      transform: [{ translateY: d.offset }, { scale: d.scale }],
                    },
                  ]}
                />
              ))}

            <Animated.View
              key={`${card.id}-${index}`}
              testID="stack-top"
              style={[cardShape, { padding: spacing.xxl, gap: spacing.lg, minHeight: 280 }, topStyle]}
            >
              <Text role="title3">{card.question}</Text>
              <QuestionFigure
                imageUrl={card.imageUrl}
                imageAlt={card.imageAlt}
                imageWidth={card.imageWidth}
                imageHeight={card.imageHeight}
              />
              {revealed ? (
                <View testID="stack-answer" accessibilityLiveRegion="polite" style={{ gap: spacing.md }}>
                  <View {...decorative} style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.divider }} />
                  {card.answer
                    ? <Text role="headline">{card.answer}</Text>
                    : <Text role="headline" color={t.textSecondary}>{NO_ANSWER}</Text>}
                  {card.explanation ? <Text role="body" color={t.textSecondary}>{card.explanation}</Text> : null}
                </View>
              ) : null}
            </Animated.View>

            {leaving && !reduceMotion ? <LeavingCard key={index} grade={leaving} bottom={stackPad} /> : null}
          </View>
        </View>
      </ScrollView>

      {/* Actions: Show answer, then the four grades */}
      <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.divider, backgroundColor: t.bg }}>
        <View style={[column, { paddingVertical: spacing.md, gap: spacing.sm }]}>
          {revealed ? (
            <>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <GradeButton grade="again" days={intervals?.again} onPress={() => grade('again')} />
                <GradeButton grade="hard" days={intervals?.hard} onPress={() => grade('hard')} />
              </View>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Button
                    label={gradeText('good', intervals?.good)}
                    accessibilityLabel={gradeName('good', intervals?.good)}
                    onPress={() => grade('good')}
                    fullWidth
                  />
                </View>
                <GradeButton grade="easy" days={intervals?.easy} onPress={() => grade('easy')} />
              </View>
            </>
          ) : (
            <Button label="Show answer" onPress={reveal} size="lg" fullWidth />
          )}
        </View>
      </View>
    </SafeAreaView>
  )
}

// ── The graded card leaving ───────────────────────────────────────────────────

/**
 * The card just graded, blank but for its grade, dropping toward the button
 * that was pressed. Decorative, and gone in a moment; not drawn under Reduce
 * Motion, where the next card only crossfades.
 */
function LeavingCard({ grade, bottom }: { grade: Grade; bottom: number }) {
  const { theme: t } = useTheme()
  const tone = GRADE_TONE[grade]
  const side = grade === 'again' || grade === 'good' ? -1 : 1
  const gone = useSharedValue(0)
  useEffect(() => { gone.value = withTiming(1, { duration: motion.duration.bar }) }, [gone])
  const style = useAnimatedStyle(() => ({
    opacity: 1 - gone.value,
    transform: [{ translateX: side * 72 * gone.value }, { translateY: 140 * gone.value }, { scale: 1 - 0.3 * gone.value }],
  }))
  return (
    <Animated.View
      testID="stack-leaving"
      pointerEvents="none"
      {...decorative}
      style={[
        {
          position: 'absolute', top: 0, left: 0, right: 0, bottom,
          borderRadius: radius.sheet, borderCurve: 'continuous', backgroundColor: t[tone.bg],
          alignItems: 'center', justifyContent: 'center',
        },
        style,
      ]}
    >
      <Text role="title3" color={t[tone.fg]}>{GRADE_LABEL[grade]}</Text>
    </Animated.View>
  )
}

// ── Grade buttons ─────────────────────────────────────────────────────────────

/** Visible label: "Good · 3 days" (just "Good" until the schedule is read). */
function gradeText(g: Grade, days: number | undefined): string {
  return days == null ? GRADE_LABEL[g] : `${GRADE_LABEL[g]} · ${formatIntervalDays(days)}`
}

/** Spoken name: "Good, next review in 3 days". */
function gradeName(g: Grade, days: number | undefined): string {
  return days == null ? GRADE_LABEL[g] : `${GRADE_LABEL[g]}, next review in ${formatIntervalDays(days)}`
}

function GradeButton({ grade, days, onPress }: { grade: Exclude<Grade, 'good'>; days: number | undefined; onPress: () => void }) {
  const { theme: t } = useTheme()
  const tone = GRADE_TONE[grade]
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={gradeName(grade, days)}
      style={({ focused }) => [
        {
          flex: 1,
          minHeight: GRADE_MIN_HEIGHT,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          borderRadius: radius.button,
          borderCurve: 'continuous',
          backgroundColor: t[tone.bg],
        },
        focusRing(t.focusRing, focused),
      ]}
    >
      <Text role="headline" color={t[tone.fg]} style={{ textAlign: 'center' }}>{gradeText(grade, days)}</Text>
    </PressableScale>
  )
}

// ── Summary ───────────────────────────────────────────────────────────────────

function StackSummary({ graded, onDone }: { graded: GradedCard[]; onDone: () => void }) {
  const { theme: t } = useTheme()
  // Each card counts once, by its first grade: the same numbers as Progress.
  const firsts = graded.filter(g => !g.repeat)
  const cameBack = new Set(graded.filter(g => g.repeat).map(g => g.id)).size
  const counts = GRADES
    .map(g => ({ g, n: firsts.filter(x => x.grade === g).length }))
    .filter(c => c.n > 0)
  const total = firsts.length
  return (
    <Screen>
      <View style={{ gap: spacing.lg, paddingTop: spacing.xl }}>
        <Text role="largeTitle" {...heading(1)}>Review done</Text>
        <Text role="body" color={t.textSecondary} style={{ fontVariant: ['tabular-nums'] }}>
          {total === 1 ? 'You reviewed 1 card.' : `You reviewed ${total} cards.`}
          {cameBack > 0 ? ` ${cameBack === 1 ? '1 card came back' : `${cameBack} cards came back`} for another look.` : ''}
        </Text>
        <FadeIn>
          <View
            style={{
              borderRadius: radius.group, borderCurve: 'continuous', backgroundColor: t.surface,
              paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
            }}
          >
            {counts.map(({ g, n }, i) => (
              <View
                key={g}
                style={{
                  minHeight: 44, justifyContent: 'center',
                  borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: t.divider,
                }}
              >
                <Text role="body" style={{ fontVariant: ['tabular-nums'] }}>{`${n} ${GRADE_LABEL[g]}`}</Text>
              </View>
            ))}
          </View>
        </FadeIn>
        <Button label="Done" onPress={onDone} size="lg" fullWidth />
      </View>
    </Screen>
  )
}
