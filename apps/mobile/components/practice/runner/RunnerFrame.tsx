import { useLayoutEffect, useRef, useState } from 'react'
import { View, ScrollView, type ViewStyle } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { ChevronDownOutlined } from '@lineiconshq/free-icons'
import { useTheme } from '../../../theme/ThemeContext'
import { radius, spacing, weight } from '../../../theme/tokens'
import { useBreakpoint, pagePadding, contentMaxWidth } from '../../../hooks/useBreakpoint'
import { WebTopSpacer } from '../../ui/WebTopSpacer'
import { Glass } from '../../ui/Glass'
import { PageTransition } from '../../ui/PageTransition'
import { PressableScale } from '../../ui/Pressable'
import { Text } from '../../ui/Text'
import { decorative, focusRing } from '../../ui/a11y'

/** The reading column: the question never runs wider than a readable measure. */
export const RUNNER_READING = contentMaxWidth('reading')

/** Less than this out of sight is only padding, not worth a cue. */
const MORE_BELOW_SLACK = 24

interface Props {
  /** The question on screen (its index): a new one slides in and starts at the top. */
  pageKey: number
  /** The one slim focus header (ExamFocusHeader / PracticeFocusHeader). */
  header: React.ReactNode
  /** Passage + question (QuestionCard). */
  question: React.ReactNode
  /** The answer choices (OptionList). */
  options: React.ReactNode
  /**
   * Answers as you go: what shows under the choices once a pick is checked
   * (AnswerFeedback). The choices then follow the question directly, so they
   * stay where they are when the explanation arrives.
   */
  feedback?: React.ReactNode
  /** The cue's words when part of the page is out of sight (default More below). */
  moreLabel?: string
  /** Footer actions (RunnerActions) — laid out inside the reading column. */
  actions: React.ReactNode
  /** Question navigator side panel; shown on expanded widths only. */
  navPanel?: React.ReactNode
  /** testID of the reading column (default runner-reading-column). */
  columnTestID?: string
  /** Overlays: review sheet, report modal. */
  children?: React.ReactNode
}

/**
 * The focus-mode frame every question runner shares (mock exam, UPCAT
 * subtest, diagnostic, flashcard quiz):
 * - a translucent glass top bar (RunnerTopBar) and a glass bottom bar, so a
 *   question reads as a full-screen modal;
 * - the question and its choices in ONE scrolling column capped at 720. On
 *   phones and tablets the choices rest at the bottom, in thumb reach, while
 *   everything fits, and simply follow the question when it does not. A
 *   "More below" cue shows whenever part of the page is out of sight, so a
 *   choice is never hidden without a sign (UX audit F12);
 * - expanded (>= 1024): the choices follow the question directly, and the
 *   question navigator sits beside the column as a side panel; elsewhere the
 *   navigator lives in the review sheet;
 * - footer actions inside the same column, never stretched across a wide window.
 */
export function RunnerFrame({
  pageKey, header, question, options, feedback, moreLabel = 'More below', actions, navPanel, columnTestID = 'runner-reading-column', children,
}: Props) {
  const { theme: t } = useTheme()
  const bp = useBreakpoint()
  const expanded = bp === 'expanded'
  const column: ViewStyle = {
    width: '100%',
    maxWidth: RUNNER_READING,
    alignSelf: 'center',
    paddingHorizontal: pagePadding(bp),
  }

  // Which way the student moved, for the slide.
  const [page, setPage] = useState<{ key: number; direction: 1 | -1 }>({ key: pageKey, direction: 1 })
  if (page.key !== pageKey) setPage({ key: pageKey, direction: pageKey > page.key ? 1 : -1 })

  const scroller = useRef<ScrollView>(null)
  const metrics = useRef({ view: 0, content: 0, y: 0 })
  const [moreBelow, setMoreBelow] = useState(false)
  const measure = (patch: Partial<typeof metrics.current>) => {
    const m = Object.assign(metrics.current, patch)
    setMoreBelow(m.view > 0 && m.content - m.view - m.y > MORE_BELOW_SLACK)
  }

  // A new question starts at the top; the first one is already there.
  const shownKey = useRef(pageKey)
  useLayoutEffect(() => {
    if (shownKey.current === pageKey) return
    shownKey.current = pageKey
    scroller.current?.scrollTo({ y: 0, animated: false })
    measure({ y: 0 })
  }, [pageKey])

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <WebTopSpacer />
      {header}

      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flex: 1 }}>
            <ScrollView
              ref={scroller}
              style={{ flex: 1 }}
              contentContainerStyle={{ flexGrow: 1, paddingTop: spacing.xl, paddingBottom: spacing.lg }}
              onLayout={e => measure({ view: e.nativeEvent.layout.height })}
              onContentSizeChange={(_w, h) => measure({ content: h })}
              onScroll={e => measure({ y: e.nativeEvent.contentOffset.y })}
              scrollEventThrottle={16}
            >
              <View testID={columnTestID} style={[column, { flexGrow: 1 }]}>
                <PageTransition pageKey={pageKey} direction={page.direction} style={{ flexGrow: 1 }}>
                  {question}
                  <View style={{ marginTop: expanded || feedback ? 0 : 'auto', paddingTop: spacing.xl }}>{options}</View>
                  {feedback ? <View style={{ paddingTop: spacing.lg }}>{feedback}</View> : null}
                </PageTransition>
              </View>
            </ScrollView>

            {moreBelow ? (
              // Only as wide as the pill, so it never covers the choices beside it.
              <View testID="runner-more-below" style={{ position: 'absolute', bottom: 0, alignSelf: 'center' }}>
                <PressableScale
                  onPress={() => scroller.current?.scrollTo({ y: metrics.current.y + metrics.current.view * 0.7, animated: true })}
                  accessibilityRole="button"
                  accessibilityLabel={moreLabel}
                  accessibilityHint="Scrolls down to the rest of the page"
                  style={({ focused }) => [
                    { minHeight: 44, justifyContent: 'center', borderRadius: radius.capsule },
                    focusRing(t.focusRing, focused),
                  ]}
                >
                  <View
                    style={{
                      flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 32,
                      paddingHorizontal: spacing.md, borderRadius: radius.capsule,
                      backgroundColor: t.surface, borderWidth: 1, borderColor: t.inputBorder,
                    }}
                  >
                    <Text role="footnote" chrome style={weight('600')}>{moreLabel}</Text>
                    <View {...decorative}>
                      <Lineicons icon={ChevronDownOutlined} size={14} color={t.textPrimary} />
                    </View>
                  </View>
                </PressableScale>
              </View>
            ) : null}
          </View>

          {/* The bottom glass bar: Previous · Questions · the one primary action. */}
          <Glass variant="header" testID="runner-bottom-bar" style={{ borderTopWidth: 1, borderTopColor: t.divider }}>
            <View
              testID="runner-footer"
              style={[column, { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm }]}
            >
              {actions}
            </View>
          </Glass>
        </View>

        {expanded && navPanel ? navPanel : null}
      </View>

      {children}
    </SafeAreaView>
  )
}
