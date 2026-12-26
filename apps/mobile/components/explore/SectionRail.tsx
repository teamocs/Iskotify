import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { AppIcon } from '../icons/AppIcon'
import type { AppIconName } from '../icons/names'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing, weight } from '../../theme/tokens'
import { selection } from '../../lib/haptics'
import { PressableScale } from '../ui/Pressable'
import { Text } from '../ui/Text'
import { decorative, focusRing } from '../ui/a11y'

export interface RailSection<T extends string> {
  key: T
  label: string
  /** Leads the chip; it plays once when the section is chosen. */
  icon?: AppIconName
}

interface Props<T extends string> {
  sections: readonly RailSection<T>[]
  value: T
  onChange: (next: T) => void
  /** Names the tab list for assistive tech. */
  accessibilityLabel: string
  testID?: string
}

const CHIP_MIN = 44

/**
 * Explore's section switcher for more sections than a segmented control
 * holds: a horizontally scrolling rail of capsule chips, each led by its icon.
 * The selected chip is an ink capsule with white text; the rest sit on the
 * surface with no outline. A tablist of
 * tabs with aria-selected (each section swaps the list below), a haptic tick
 * per change. On iOS the rail sits after the section list in the tree (see
 * app/(tabs)/explore.tsx), so native tabs never track this horizontal scroll.
 */
export function SectionRail<T extends string>({ sections, value, onChange, accessibilityLabel, testID }: Props<T>) {
  const { theme: t } = useTheme()
  const [taps, setTaps] = useState<Partial<Record<T, number>>>({})
  const choose = (key: T) => {
    selection()
    setTaps(prev => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }))
    onChange(key)
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
    >
      <View
        testID={testID}
        accessibilityRole="tablist"
        accessibilityLabel={accessibilityLabel}
        style={{ flexDirection: 'row', gap: spacing.sm }}
      >
        {sections.map(({ key, label, icon }) => {
          const on = key === value
          // react-native-web only lets Space activate role="button"; a tab must too.
          const webKeys = {
            onKeyDown: (e: { key?: string; repeat?: boolean; preventDefault?: () => void }) => {
              if (e.key !== ' ' && e.key !== 'Spacebar') return
              e.preventDefault?.()
              if (!e.repeat && !on) choose(key)
            },
          } as Record<string, unknown>
          return (
            <PressableScale
              key={key}
              {...webKeys}
              onPress={() => { if (!on) choose(key) }}
              accessibilityRole="tab"
              accessibilityLabel={label}
              aria-selected={on}
              style={({ pressed, focused }) => [
                {
                  minHeight: CHIP_MIN,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.sm,
                  paddingHorizontal: spacing.lg,
                  borderRadius: radius.capsule,
                  backgroundColor: on ? t.textPrimary : pressed ? t.surface2 : t.surface,
                },
                focusRing(t.focusRing, focused),
              ]}
            >
              {icon ? (
                <View {...decorative}>
                  <AppIcon name={icon} size={20} color={on ? t.textInverse : t.accentText} playKey={taps[key]} />
                </View>
              ) : null}
              <Text role="subheadline" chrome color={on ? t.textInverse : t.textPrimary} style={weight(on ? '600' : '500')} numberOfLines={1}>
                {label}
              </Text>
            </PressableScale>
          )
        })}
      </View>
    </ScrollView>
  )
}
