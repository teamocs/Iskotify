import { useEffect, useRef } from 'react'
// RN Image is fine for the tiny bundled app icon.
// react-doctor-disable-next-line react-doctor/rn-prefer-expo-image
import {
  AccessibilityInfo, Image, Platform, Pressable, ScrollView, Text, View, findNodeHandle,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { ChevronLeftOutlined, CheckOutlined } from '@lineiconshq/free-icons'
import { useTheme } from '../../theme/ThemeContext'
import { weight, radius, spacing, iosTextStyle } from '../../theme/tokens'
import { useBreakpoint, pagePadding } from '../../hooks/useBreakpoint'
import { Button } from '../ui/Button'
import { ProgressBar } from '../ui/ProgressBar'
import { PageTransition } from '../ui/PageTransition'
import { decorative, focusRing, heading, type WebPressableState } from '../ui/a11y'
import { TAGLINE } from '../auth/BrandPanel'
import { ONBOARDING_STEPS, stepPosition, type Section, type StepId } from './flow'

// Native: lift the sticky Continue above the software keyboard. Web needs
// nothing (the browser resizes the viewport).
const NativeKAV: React.ComponentType<{ behavior: 'padding'; style?: object; children: React.ReactNode }> | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- native-only module; a static import would pull it into the web bundle
  Platform.OS === 'web' ? null : require('react-native-keyboard-controller').KeyboardAvoidingView

/** Onboarding column: narrower than the 720 reading width, one question needs little room. */
const COLUMN = 560

/** What each step asks, in a few words, for the desktop rail. */
const SECTION_HINT: Record<Section, string> = {
  'Before we start': 'Your age and consent',
  'About you': 'Your name and grade',
  'Your exam': 'What you are preparing for',
  'Quick check': 'Optional warm-up',
}

const SECTIONS: { name: Section; hint: string }[] = ONBOARDING_STEPS.map(s => ({ name: s.section, hint: SECTION_HINT[s.section] }))

interface Props {
  step: StepId
  title: string
  description?: string
  onBack?: () => void
  /** A text button top-right that moves on without answering. */
  onSkip?: () => void
  /** What skipping does, in words: "Skip the check", "Decide later". */
  skipLabel?: string
  /** Which page of the step is showing (a question in the quick check). */
  page?: number
  primaryLabel?: string
  onPrimary?: () => void
  primaryDisabled?: boolean
  primaryLoading?: boolean
  /** Plain-words reason Continue is disabled, shown next to the button. */
  primaryHint?: string
  /** Scroll the body (default). Set false when the body owns a list. */
  scroll?: boolean
  children: React.ReactNode
}

/**
 * Wide windows: where the student is in the four steps. Done sections get a
 * check, the current one is filled and marked aria-current="step".
 */
function SectionRail({ current }: { current: Section }) {
  const { theme: t } = useTheme()
  const currentIdx = SECTIONS.findIndex(s => s.name === current)
  return (
    <View
      testID="section-rail"
      style={{
        width: 320, backgroundColor: t.surface, borderRadius: radius.sheet, borderCurve: 'continuous',
        padding: spacing.xxl, justifyContent: 'space-between', gap: spacing.xxl,
        borderWidth: 1, borderColor: t.border,
      }}
    >
      <View style={{ gap: spacing.xxl }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Image
            source={require('../../assets/images/icon.png')}
            style={{ width: 32, height: 32, borderRadius: radius.chip }}
            accessibilityIgnoresInvertColors
            accessible={false}
          />
          <Text style={iosTextStyle('headline', t.textPrimary)} maxFontSizeMultiplier={1.4}>Iskotify</Text>
        </View>
        <View style={{ gap: spacing.xs }}>
          <Text style={iosTextStyle('title3', t.textPrimary)} maxFontSizeMultiplier={1.4}>Let&apos;s set up your plan</Text>
          <Text style={iosTextStyle('footnote', t.textSecondary)} maxFontSizeMultiplier={1.6}>
            Four short parts. Your answers save as you go.
          </Text>
        </View>
        <View>
          {SECTIONS.map((s, i) => {
            const done = i < currentIdx
            const isCurrent = i === currentIdx
            return (
              <View
                key={s.name}
                testID={`section-${s.name}`}
                aria-current={isCurrent ? 'step' : undefined}
                accessible
                accessibilityLabel={`${s.name}, ${done ? 'done' : isCurrent ? 'current' : 'next'}`}
                style={{ flexDirection: 'row', gap: spacing.md, minHeight: 56 }}
              >
                <View style={{ alignItems: 'center' }}>
                  <View
                    style={{
                      width: 28, height: 28, borderRadius: radius.capsule, alignItems: 'center', justifyContent: 'center',
                      backgroundColor: isCurrent ? t.accent : done ? t.accentSurface : 'transparent',
                      borderWidth: isCurrent || done ? 0 : 1.5, borderColor: t.inputBorder,
                    }}
                  >
                    {done ? <Lineicons icon={CheckOutlined} size={14} color={t.accentText} /> : (
                      <Text style={{ ...iosTextStyle('footnote', isCurrent ? t.textInverse : t.textSecondary), ...weight('600') }} maxFontSizeMultiplier={1.2}>
                        {String(i + 1)}
                      </Text>
                    )}
                  </View>
                  {i < SECTIONS.length - 1 ? (
                    <View style={{ flex: 1, width: 2, marginVertical: spacing.xs, backgroundColor: done ? t.accentBorder : t.divider }} />
                  ) : null}
                </View>
                <View style={{ flex: 1, paddingTop: 4, paddingBottom: spacing.md }}>
                  <Text style={isCurrent ? iosTextStyle('headline', t.textPrimary) : { ...iosTextStyle('footnote', t.textSecondary), ...weight('600') }} maxFontSizeMultiplier={1.4}>
                    {s.name}
                  </Text>
                  <Text style={iosTextStyle('caption', t.textSecondary)} maxFontSizeMultiplier={1.4}>
                    {s.hint}
                  </Text>
                </View>
              </View>
            )
          })}
        </View>
      </View>
      <Text style={{ ...iosTextStyle('footnote', t.accentText), ...weight('600') }} maxFontSizeMultiplier={1.4}>{TAGLINE}</Text>
    </View>
  )
}

/**
 * One onboarding step: back · "Step n of 4 · section" · skip, a progress
 * bar, the question as the page's level-1 heading, the answer controls, and a
 * full-width Continue (the one primary action) that rides above the keyboard.
 * Screen-reader focus moves to the question on every step.
 *
 * Phones and tablets: one column, Continue pinned to the bottom edge. Wide
 * windows: the question sits in a card with its Continue inside it, beside a
 * rail of the four steps, instead of a thin column stranded on a 1440px
 * field with a full-bleed bar at the bottom of the window.
 */
export function StepShell({
  step, title, description, onBack, onSkip, skipLabel = 'Skip', page: subPage = 0, primaryLabel, onPrimary, primaryDisabled, primaryLoading,
  primaryHint, scroll = true, children,
}: Props) {
  const { theme: t } = useTheme()
  const bp = useBreakpoint()
  const wide = bp === 'expanded'
  const gutter = wide ? spacing.xxxl : pagePadding(bp)
  const pos = stepPosition(step)
  const titleRef = useRef<Text>(null)
  const scrollRef = useRef<ScrollView>(null)
  // A page is a step, or a question within the quick check: forward moves
  // enter from the trailing edge, Back from the leading.
  const page = `${step}:${subPage}`
  const order = pos.index * 100 + subPage
  const lastOrder = useRef(order)
  const direction: 1 | -1 = order < lastOrder.current ? -1 : 1
  useEffect(() => { lastOrder.current = order }, [order])

  useEffect(() => {
    // A new page starts at its top, not where the last one was scrolled to.
    scrollRef.current?.scrollTo?.({ y: 0, animated: false })
    if (Platform.OS === 'web') return
    const id = setTimeout(() => {
      const node = titleRef.current ? findNodeHandle(titleRef.current) : null
      if (node) AccessibilityInfo.setAccessibilityFocus(node)
    }, 150)
    return () => clearTimeout(id)
  }, [page])

  const column = { width: '100%' as const, maxWidth: wide ? undefined : COLUMN, alignSelf: 'center' as const, paddingHorizontal: gutter }

  const body = (
    <>
      <View style={[column, { paddingTop: wide ? spacing.xl : spacing.xs }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, marginLeft: onBack ? -spacing.sm : 0 }}>
          {onBack ? (
            <Pressable
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={(state) => {
                const { pressed, hovered, focused } = state as WebPressableState
                return [{
                  width: 44, height: 44, borderRadius: radius.capsule, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: pressed || hovered ? t.surface2 : 'transparent',
                }, focusRing(t.focusRing, focused)]
              }}
            >
              <View {...decorative}>
                <Lineicons icon={ChevronLeftOutlined} size={22} color={t.textPrimary} />
              </View>
            </Pressable>
          ) : null}
          <View style={{ flex: 1, minWidth: 0, paddingHorizontal: onBack ? spacing.xs : 0 }}>
            <Text style={{ ...iosTextStyle('footnote', t.textSecondary), ...weight('600') }} maxFontSizeMultiplier={1.6}>
              {`Step ${pos.index} of ${pos.total}`}
            </Text>
            <Text style={iosTextStyle('caption', t.textSecondary)} maxFontSizeMultiplier={1.6}>{pos.section}</Text>
          </View>
          {onSkip ? (
            <Pressable
              onPress={onSkip}
              accessibilityRole="button"
              accessibilityLabel={skipLabel}
              style={(state) => {
                const { pressed, hovered, focused } = state as WebPressableState
                return [{
                  minHeight: 44, minWidth: 44, paddingHorizontal: spacing.md, borderRadius: radius.button,
                  alignItems: 'center', justifyContent: 'center',
                  backgroundColor: pressed || hovered ? t.surface2 : 'transparent',
                }, focusRing(t.focusRing, focused)]
              }}
            >
              <Text style={[iosTextStyle('body', t.accentText), weight('600')]} maxFontSizeMultiplier={1.6}>{skipLabel}</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={{ marginTop: spacing.sm }}>
          <ProgressBar value={pos.index / pos.total} label={`Onboarding progress, step ${pos.index} of ${pos.total}`} height={4} />
        </View>
        <PageTransition pageKey={page} direction={direction} style={{ marginTop: spacing.xxl, gap: spacing.sm }}>
          <Text
            ref={titleRef}
            {...heading(1)}
            style={iosTextStyle('largeTitle', t.textPrimary)}
            maxFontSizeMultiplier={1.6}
          >
            {title}
          </Text>
          {description ? (
            <Text style={iosTextStyle('body', t.textSecondary)} maxFontSizeMultiplier={2}>
              {description}
            </Text>
          ) : null}
        </PageTransition>
      </View>

      {scroll ? (
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={{ paddingTop: spacing.xl, paddingBottom: spacing.xxl }}
        >
          <PageTransition pageKey={page} direction={direction} style={column}>{children}</PageTransition>
        </ScrollView>
      ) : (
        <PageTransition pageKey={page} direction={direction} style={[column, { flex: 1, paddingTop: spacing.lg }]}>{children}</PageTransition>
      )}

      {primaryLabel && onPrimary ? (
        <View style={wide ? undefined : { borderTopWidth: 1, borderTopColor: t.border, backgroundColor: t.bg }}>
          <View style={[column, { paddingVertical: wide ? spacing.xl : spacing.md, gap: spacing.sm }]}>
            {primaryHint ? (
              <Text
                accessibilityLiveRegion="polite"
                style={[iosTextStyle('footnote', t.textSecondary), { textAlign: 'center' }]}
                maxFontSizeMultiplier={2}
              >
                {primaryHint}
              </Text>
            ) : null}
            <Button
              label={primaryLabel}
              onPress={onPrimary}
              disabled={primaryDisabled}
              loading={primaryLoading}
              size="lg"
              fullWidth
            />
          </View>
        </View>
      ) : null}
    </>
  )

  if (wide) {
    const frame = (
      <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', padding: spacing.xxl, gap: spacing.xxl }}>
        <SectionRail current={pos.section} />
        <View
          style={{
            flex: 1, maxWidth: 720, backgroundColor: t.surface, borderRadius: radius.sheet, borderCurve: 'continuous',
            boxShadow: t.shadowMd, overflow: 'hidden',
          }}
        >
          {body}
        </View>
      </View>
    )
    return (
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: t.bg }}>
        {NativeKAV && Platform.OS !== 'web' ? <NativeKAV behavior="padding" style={{ flex: 1 }}>{frame}</NativeKAV> : frame}
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: t.bg, paddingTop: Platform.OS === 'web' ? spacing.md : 0 }}>
      {NativeKAV && Platform.OS !== 'web'
        ? <NativeKAV behavior="padding" style={{ flex: 1 }}>{body}</NativeKAV>
        : <View style={{ flex: 1 }}>{body}</View>}
    </SafeAreaView>
  )
}
