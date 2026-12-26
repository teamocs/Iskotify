import { useMemo, useState } from 'react'
import { View, useWindowDimensions, type ViewStyle } from 'react-native'
import { router } from 'expo-router'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { PlusOutlined } from '@lineiconshq/free-icons'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing } from '../../theme/tokens'
import { AppIcon } from '../icons/AppIcon'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { ErrorState } from '../ui/ErrorState'
import { PressableScale } from '../ui/Pressable'
import { Skeleton } from '../ui/Skeleton'
import { Text } from '../ui/Text'
import { decorative, focusRing } from '../ui/a11y'
import { AddExamSheet } from './AddExamSheet'
import { useNow } from './useNow'
import { isSchoolFocusSlug } from '../../utils/focusSlug'
import { pickCountdowns } from '../../utils/todayNextStep'
import { focusExamScore } from '../../utils/focusExamScore'
import { practiceAvailability, practiceAvailabilityLabel, resolveFocusTileRoute } from '../../utils/focusExamSlots'
import type { ExamListingSummary, BlueprintInfo } from '../../hooks/useHomeCatalog'

interface FocusedExamInput {
  slug: string
  priority: number
  title: string
  type: string
  examDate: number | null
}

interface Props {
  focusedListings: FocusedExamInput[]
  examListings: ExamListingSummary[]
  /** RUNNABLE blueprint slugs (useHomeCatalog): an exam outside it has no mock to take. */
  blueprintSlugs: string[]
  /** Exams with flashcard topics to review (practice without a mock). */
  reviewSlugs?: ReadonlySet<string>
  /** False until blueprints and topics have loaded: no "coming soon" label before that. */
  availabilityKnown: boolean
  blueprintInfo: Map<string, BlueprintInfo>
  listingMockBest: Map<string, number>
  listingAccuracy: Record<string, number>
  streakDays: number
  onAddListing: (slug: string) => void | Promise<void>
  loading: boolean
  error: boolean
  onRetry: () => void
}

// Hoisted: building an Intl formatter is slow. Exam dates are date-only
// values at UTC midnight, so their calendar parts are read in UTC.
const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' })
const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' })

/** The tile's date line, day before month: "Sat, 9 Aug". */
export function examTileDate(dateMs: number): string {
  const d = new Date(dateMs)
  return `${WEEKDAY.format(d)}, ${d.getUTCDate()} ${MONTH.format(d)}`
}

const dayUnit = (days: number) => (days === 1 ? 'day' : 'days')

/** Two tiles need about 140 each; from this text size on, each takes the full width. */
const ONE_COLUMN_FONT_SCALE = 1.5
const NO_SLUGS: ReadonlySet<string> = new Set()

/**
 * Today's small tiles, under the next step: one per exam in focus, then the
 * streak. An exam with a date ahead counts its days and opens its page; one
 * without shows the student's score and opens its practice. The grid wraps,
 * and an odd last tile takes the whole row. No pace line: there is no real
 * pace data (owner, 2026-10-13).
 */
export function TodayTiles({
  focusedListings, examListings, blueprintSlugs, reviewSlugs = NO_SLUGS, availabilityKnown, blueprintInfo,
  listingMockBest, listingAccuracy, streakDays, onAddListing, loading, error, onRetry,
}: Props) {
  const { theme: t } = useTheme()
  const now = useNow()
  const [pickerOpen, setPickerOpen] = useState(false)

  // Exams only: a school-level focus has no exam tile.
  const exams = useMemo(
    () => focusedListings.filter(l => l.type === 'exam' && !isSchoolFocusSlug(l.slug)).sort((a, b) => a.priority - b.priority),
    [focusedListings],
  )
  const countdowns = pickCountdowns(exams, now)
  const focusedSlugs = useMemo(() => exams.map(e => e.slug), [exams])
  const undated = exams.filter(e => !countdowns.some(c => c.slug === e.slug))
  const nameOf = (slug: string, title: string) => blueprintInfo.get(slug)?.acronym ?? title

  const add = () => setPickerOpen(true)
  const streak = streakDays > 0 ? <StreakTile days={streakDays} /> : null

  return (
    <View testID="today-tiles" style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {exams.length > 0 ? (
          <>
            {countdowns.map(c => {
              const when = c.days === 0 ? 'today' : `${c.days} ${dayUnit(c.days)} to go`
              const date = examTileDate(c.dateMs)
              return (
                <ExamTile
                  key={c.slug}
                  slug={c.slug}
                  name={nameOf(c.slug, c.title)}
                  title={c.title}
                  value={c.days === 0 ? 'Today' : String(c.days)}
                  unit={c.days === 0 ? undefined : dayUnit(c.days)}
                  note={date}
                  spoken={`${when}, ${date}`}
                  route={`/listings/${c.slug}`}
                />
              )
            })}
            {undated.map(e => {
              const { pct, label } = focusExamScore(listingMockBest.get(e.slug), listingAccuracy[e.slug])
              // "Practice coming soon" / "Mock exam coming soon": only once we actually know.
              const missing = availabilityKnown
                ? practiceAvailabilityLabel(practiceAvailability(e.slug, blueprintSlugs, reviewSlugs))
                : null
              const note = [pct != null ? label : null, missing].filter(Boolean).join(' · ')
              const score = pct != null ? `${label.toLowerCase()} ${pct}%` : 'no score yet'
              return (
                <ExamTile
                  key={e.slug}
                  slug={e.slug}
                  name={nameOf(e.slug, e.title)}
                  title={e.title}
                  value={pct != null ? `${pct}%` : undefined}
                  headline={pct == null ? 'No score yet' : undefined}
                  note={note || undefined}
                  spoken={missing ? `${score}, ${missing.toLowerCase()}` : score}
                  // null while availability is unknown and the route depends on it: the tile waits.
                  route={resolveFocusTileRoute(e.slug, pct != null, blueprintSlugs, reviewSlugs, availabilityKnown)}
                />
              )
            })}
          </>
        ) : (
          <View style={{ flexGrow: 1, flexBasis: '100%', backgroundColor: t.surface, borderRadius: radius.group, borderCurve: 'continuous' }}>
            {loading ? (
              <View style={{ padding: spacing.lg, gap: spacing.md }}>
                <Skeleton accessible label="Loading your exams" width="50%" height={18} />
                <Skeleton width="30%" height={40} />
              </View>
            ) : error ? (
              <ErrorState title="Couldn't load your exams" onRetry={onRetry} />
            ) : (
              <EmptyState
                title="No exams yet"
                body="Add the exams you're taking to see their countdowns."
                actionLabel="Add an exam"
                actionVariant="secondary"
                onAction={add}
              />
            )}
          </View>
        )}
        {streak}
      </View>
      {exams.length > 0 ? (
        <Button
          label="Add an exam"
          variant="ghost"
          size="sm"
          icon={<Lineicons icon={PlusOutlined} size={16} color={t.accentText} />}
          onPress={add}
        />
      ) : null}
      <AddExamSheet
        visible={pickerOpen}
        focusedSlugs={focusedSlugs}
        examListings={examListings}
        blueprintSlugs={blueprintSlugs}
        blueprintInfo={blueprintInfo}
        reviewSlugs={reviewSlugs}
        availabilityKnown={availabilityKnown}
        onAdd={onAddListing}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  )
}

function useTileStyle(): ViewStyle {
  const { theme: t } = useTheme()
  const { fontScale } = useWindowDimensions()
  return {
    flexGrow: 1, flexBasis: fontScale >= ONE_COLUMN_FONT_SCALE ? '100%' : 140, minWidth: 0, minHeight: 112,
    backgroundColor: t.surface, borderRadius: radius.group, borderCurve: 'continuous',
    padding: spacing.lg, gap: spacing.xs,
  }
}

/** The tile's big number and its unit. */
function Value({ value, unit }: { value: string; unit?: string }) {
  const { theme: t } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs, flexWrap: 'wrap' }}>
      <Text role="numericLg" maxFontSizeMultiplier={1.4}>{value}</Text>
      {unit ? <Text role="subheadline" color={t.textSecondary}>{unit}</Text> : null}
    </View>
  )
}

function ExamTile({ slug, name, title, value, unit, headline, note, spoken, route }: {
  slug: string
  /** What the tile shows ("UPCAT"); `title` is the exam's full listing title. */
  name: string
  title: string
  value?: string
  unit?: string
  /** Words in place of the number. */
  headline?: string
  note?: string
  spoken: string
  route: string | null
}) {
  const { theme: t } = useTheme()
  const tile = useTileStyle()
  const waiting = route === null
  return (
    <PressableScale
      testID={`exam-tile-${slug}`}
      onPress={() => { if (route) router.push(route as never) }}
      disabled={waiting}
      aria-disabled={waiting}
      accessibilityRole="button"
      // The visible name must be part of the spoken one (WCAG 2.5.3).
      accessibilityLabel={`${title.includes(name) ? title : `${name}, ${title}`}, ${spoken}`}
      accessibilityHint={waiting ? 'Checking availability' : undefined}
      style={({ pressed, focused }) => [
        tile,
        pressed ? { backgroundColor: t.surfaceSubtle } : null,
        focusRing(t.focusRing, focused),
      ]}
    >
      <Text role="footnote" numberOfLines={2} style={{ fontWeight: '600' }}>{name}</Text>
      {value ? <Value value={value} unit={unit} /> : null}
      {headline ? <Text role="headline">{headline}</Text> : null}
      {note ? <Text role="footnote" color={t.textSecondary}>{note}</Text> : null}
    </PressableScale>
  )
}

function StreakTile({ days }: { days: number }) {
  const tile = useTileStyle()
  return (
    <View testID="streak-tile" accessible accessibilityLabel={`${days}-day streak`} style={tile}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
        <Text role="footnote" style={{ flexShrink: 1, fontWeight: '600' }}>Streak</Text>
        <View {...decorative}><AppIcon name="streak" size={24} /></View>
      </View>
      <Value value={String(days)} unit={dayUnit(days)} />
    </View>
  )
}
