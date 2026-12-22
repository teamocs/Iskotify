import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing } from '../../theme/tokens'
import { PressableScale } from '../ui/Pressable'
import { Text } from '../ui/Text'
import { focusRing } from '../ui/a11y'

/** The story's buttons on solid maroon: one white fill per screen, the rest plain text. */
export function StoryButton({ label, onPress, quiet, accessibilityLabel }: {
  label: string
  onPress: () => void
  quiet?: boolean
  accessibilityLabel?: string
}) {
  const { theme: t } = useTheme()
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed, hovered, focused }) => [{
        minHeight: quiet ? 44 : 52, paddingHorizontal: spacing.lg, borderRadius: radius.button, borderCurve: 'continuous',
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: quiet ? (pressed || hovered ? t.accentPressed : 'transparent') : pressed ? t.surface2 : t.surface,
      }, focusRing(t.textInverse, focused)]}
    >
      <Text role="headline" color={quiet ? t.textInverse : t.accentText} maxFontSizeMultiplier={1.4}>{label}</Text>
    </PressableScale>
  )
}
