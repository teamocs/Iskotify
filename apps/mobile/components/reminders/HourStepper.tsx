import { Platform, View, type AccessibilityActionEvent } from 'react-native'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { ChevronLeftOutlined } from '@lineiconshq/free-icons'
import { useTheme } from '../../theme/ThemeContext'
import { layout, radius, spacing } from '../../theme/tokens'
import { formatHour } from '../../utils/formatHour'
import { PressableScale } from '../ui/Pressable'
import { Text } from '../ui/Text'
import { decorative, focusRing } from '../ui/a11y'

/** A 44pt round stepper button (Earlier / Later). */
function StepButton({ label, direction, disabled, onPress }: { label: string; direction: 'back' | 'forward'; disabled: boolean; onPress: () => void }) {
  const { theme: t } = useTheme()
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      style={({ pressed, hovered, focused }) => [{
        width: layout.headerButton.hit, height: layout.headerButton.hit, borderRadius: radius.capsule,
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: t.inputBorder,
        backgroundColor: pressed || (hovered && !disabled) ? t.surface2 : t.surface,
      }, focusRing(t.focusRing, focused)]}
    >
      <View {...decorative} style={direction === 'forward' ? { transform: [{ scaleX: -1 }] } : null}>
        <Lineicons icon={ChevronLeftOutlined} size={16} color={t.textPrimary} />
      </View>
    </PressableScale>
  )
}

/**
 * An hour of the day, as an InsetRow's trailing control: Earlier · value ·
 * Later, the buttons named by the setting.
 *
 * - Native: one adjustable control named by the setting (swipe up/down on
 *   iOS, volume keys on TalkBack); the buttons stay for touch.
 * - Web: a labelled group, never a slider. A slider's children are
 *   presentational in ARIA, so its buttons could be unreachable; in a group
 *   both buttons stay their own keyboard tab stops and the value stays text.
 */
export function HourStepper({ label, hour, disabled, onChange }: {
  label: string; hour: number; disabled: boolean; onChange: (hour: number) => void
}) {
  const value = formatHour(hour)
  const onEarlier = () => onChange((hour + 23) % 24)
  const onLater = () => onChange((hour + 1) % 24)
  const onAction = (e: AccessibilityActionEvent) => {
    if (disabled) return
    if (e.nativeEvent.actionName === 'increment') onLater()
    if (e.nativeEvent.actionName === 'decrement') onEarlier()
  }
  const name = label.charAt(0).toLowerCase() + label.slice(1)
  const container = Platform.OS === 'web'
    // `accessible` is not a DOM prop on react-native-web, so the group itself
    // is not a tab stop; it only names its children.
    ? { accessible: true, role: 'group' as const, 'aria-label': label }
    : {
        accessible: true,
        accessibilityRole: 'adjustable' as const,
        accessibilityLabel: label,
        accessibilityValue: { text: value },
        accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
        onAccessibilityAction: onAction,
        'aria-disabled': disabled,
      }
  return (
    <View {...container} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <StepButton label={`Earlier ${name}`} direction="back" disabled={disabled} onPress={onEarlier} />
      <Text
        role="headline"
        accessibilityLiveRegion="polite"
        maxFontSizeMultiplier={1.5}
        style={{ minWidth: 76, textAlign: 'center', fontVariant: ['tabular-nums'] }}
      >
        {value}
      </Text>
      <StepButton label={`Later ${name}`} direction="forward" disabled={disabled} onPress={onLater} />
    </View>
  )
}
