import { useState } from 'react'
import { View, Text, Pressable, type ViewProps } from 'react-native'
import { useTheme } from '../../../theme/ThemeContext'
import { radius, spacing, iosTextStyle } from '../../../theme/tokens'
import { FadeIn } from '../../ui/FadeIn'
import { OpenChevron } from '../../ui/OpenChevron'
import { focusRing, type WebPressableState } from '../../ui/a11y'
import { SectionHeader } from '../../ui/SectionHeader'
import { ReviewCard, type ReviewCardProps } from '../ReviewCard'
import { groupReviewBySection } from '../../../utils/examBuilder'
import { useGradualCounts } from '../../../hooks/useGradualCounts'

/** Room kept for a card that is not drawn yet, so the headings below hardly move. */
const CARD_HEIGHT_GUESS = 560

/** One reviewed question: everything ReviewCard needs, plus the section it belongs to. */
export type RunnerReviewItem = Omit<ReviewCardProps, 'index' | 'selectedIndex'> & {
  id: string
  sectionName: string
  /** Its number in the run, when the list leaves some questions out. */
  number?: number
}

interface Props {
  items: RunnerReviewItem[]
  answers: Record<number, number>
  /** Open every section (the results screen's "Review N answers" action). */
  expandAll?: boolean
  onLayout?: ViewProps['onLayout']
}

/**
 * Every runner's results review: one collapsed section per subtest / subject,
 * mistakes first inside each, expanded on demand. Keeps a long results page
 * scannable on a phone. Cards are drawn a few per frame (useGradualCounts), so
 * opening a 240-item mock never freezes the page.
 */
export function RunnerReview({ items, answers, expandAll = false, onLayout }: Props) {
  const { theme: t } = useTheme()
  const sections = groupReviewBySection(items, answers, items.map(i => i.correctIndex))
  const [open, setOpen] = useState<Record<string, boolean>>({})
  // "Review N answers" opens everything, once: each section can still be closed.
  const [wasExpandAll, setWasExpandAll] = useState(expandAll)
  if (wasExpandAll !== expandAll) { setWasExpandAll(expandAll); setOpen({}) }
  const isSectionOpen = (name: string) => open[name] ?? expandAll
  const { counts, forget } = useGradualCounts(
    Object.fromEntries(sections.filter(sec => isSectionOpen(sec.sectionName)).map(sec => [sec.sectionName, sec.total])),
  )

  if (items.length === 0) return null

  return (
    <View onLayout={onLayout}>
      <SectionHeader title="Review" subtitle="Mistakes first, with explanations" />
      <View style={{ gap: spacing.sm }}>
        {sections.map(sec => {
          const isOpen = isSectionOpen(sec.sectionName)
          const pending = sec.total - (counts[sec.sectionName] ?? 0)
          const toReview = sec.total - sec.correct
          const reviewLine = toReview === 0 ? 'All correct' : `${toReview} to review`
          return (
            <View
              key={sec.sectionName}
              style={{
                backgroundColor: t.surface, borderWidth: 1, borderColor: t.border,
                borderRadius: radius.group, borderCurve: 'continuous', overflow: 'hidden',
              }}
            >
              <Pressable
                onPress={() => {
                  if (isOpen) forget(sec.sectionName)
                  setOpen(prev => ({ ...prev, [sec.sectionName]: !isOpen }))
                }}
                accessibilityRole="button"
                accessibilityLabel={`${sec.sectionName}, ${reviewLine}`}
                aria-expanded={isOpen}
                style={(state) => {
                  const { pressed, focused } = state as WebPressableState
                  return [
                    {
                      minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.md,
                      paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
                      backgroundColor: pressed ? t.surface2 : 'transparent',
                    },
                    focusRing(t.focusRing, focused),
                  ]
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={iosTextStyle('headline', t.textPrimary)} maxFontSizeMultiplier={1.6}>{sec.sectionName}</Text>
                  <Text style={iosTextStyle('caption', t.textSecondary)} maxFontSizeMultiplier={1.6}>{reviewLine}</Text>
                </View>
                <OpenChevron open={isOpen} />
              </Pressable>
              {isOpen ? (
                <FadeIn>
                  <View
                    testID={`review-section-${sec.sectionName}`}
                    aria-busy={pending > 0}
                    style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md + pending * CARD_HEIGHT_GUESS }}
                  >
                    {sec.questionRefs.slice(0, counts[sec.sectionName]).map(ref => {
                      const item = items[ref.flatIndex]
                      if (!item) return null
                      const { id, sectionName: _section, number, ...card } = item
                      return (
                        <ReviewCard key={id} {...card} index={number ?? ref.flatIndex + 1} selectedIndex={answers[ref.flatIndex]} />
                      )
                    })}
                  </View>
                </FadeIn>
              ) : null}
            </View>
          )
        })}
      </View>
    </View>
  )
}
