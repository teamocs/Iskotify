import { useEffect } from 'react'
import { AccessibilityInfo, Platform, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '../../theme/ThemeContext'
import { layout, radius, spacing } from '../../theme/tokens'
import { useBreakpoint } from '../../hooks/useBreakpoint'
import { FadeIn } from './FadeIn'
import { InfoBanner } from './InfoBanner'

/** Long enough to read the line and reach for its action. */
export const SNACKBAR_MS = 6000

export interface SnackbarMessage {
  /** Changes with each message, so the same words twice are said twice. */
  key: number
  text: string
  actionLabel?: string
  onAction?: () => void
}

/**
 * A short line above the tab bar saying what just happened, with one way to
 * take it back. It leaves by itself, so it never carries the only way to do
 * something. Render it after the screen's own content.
 */
export function Snackbar({ message, onDismiss, aboveTabBar = true }: {
  message: SnackbarMessage | null
  onDismiss: () => void
  /** False on a page that has no tab bar. */
  aboveTabBar?: boolean
}) {
  const { theme: t } = useTheme()
  const insets = useSafeAreaInsets()
  const bp = useBreakpoint()
  const clearsBar = aboveTabBar && !(Platform.OS === 'web' && bp === 'expanded')
  const key = message?.key
  const text = message?.text

  useEffect(() => {
    if (key === undefined || !text) return
    // iOS has no live regions; the others read the one below.
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text)
    const timer = setTimeout(onDismiss, SNACKBAR_MS)
    return () => clearTimeout(timer)
  }, [key, text, onDismiss])

  return (
    <View
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
      aria-live="polite"
      style={{
        position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: spacing.lg,
        bottom: insets.bottom + (clearsBar ? layout.capsuleClearance : spacing.xl),
      }}
    >
      {message ? (
        <FadeIn key={message.key} testID="snackbar">
          <View style={{ backgroundColor: t.surface, borderRadius: radius.group, borderCurve: 'continuous', maxWidth: 440 }}>
            <InfoBanner message={message.text} actionLabel={message.actionLabel} onAction={message.onAction} />
          </View>
        </FadeIn>
      ) : null}
    </View>
  )
}
