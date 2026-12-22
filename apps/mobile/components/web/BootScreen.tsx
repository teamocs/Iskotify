import { Text, View } from 'react-native'
import Logo from '../../assets/images/logo.svg'
import { iosTextStyle, lightTheme, radius, spacing } from '../../theme/tokens'

/**
 * The web's first paint. It is in the static HTML, so it must draw before any
 * JavaScript arrives (10 seconds or more on slow data): the logo is inline SVG,
 * never an image request, and the bar and the late hint move by CSS alone
 * (BOOT_STYLES, app/+html.tsx). It sits outside ThemeProvider, so nothing
 * here may call useTheme (components/ui/Text does).
 */
export function BootScreen() {
  return (
    <View
      role="status"
      style={{
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, padding: spacing.xxl,
        backgroundColor: lightTheme.bg, alignItems: 'center', justifyContent: 'center', gap: spacing.lg,
      }}
    >
      <View aria-hidden style={{ width: 80, height: 80, borderRadius: radius.card, overflow: 'hidden' }}>
        <Logo width={80} height={80} />
      </View>
      <Text style={iosTextStyle('headline', lightTheme.textPrimary)}>Getting Iskotify ready</Text>
      <View aria-hidden nativeID="boot-track" style={{ width: 120, height: 4, borderRadius: radius.capsule, overflow: 'hidden', backgroundColor: lightTheme.divider }}>
        <View nativeID="boot-bar" style={{ width: 48, height: 4, borderRadius: radius.capsule, backgroundColor: lightTheme.accent }} />
      </View>
      <View nativeID="boot-hint">
        <Text style={[iosTextStyle('subheadline', lightTheme.textSecondary), { textAlign: 'center' }]}>
          The first visit takes the longest on slow data.
        </Text>
      </View>
    </View>
  )
}
