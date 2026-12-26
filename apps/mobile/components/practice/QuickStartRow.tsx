import { useState } from 'react'
import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing } from '../../theme/tokens'
import { AppIcon } from '../icons/AppIcon'
import { decorative, focusRing } from '../ui/a11y'
import { PressableScale } from '../ui/Pressable'
import { Text } from '../ui/Text'
import type { QuickStartTile } from '../../utils/practiceQuickStart'

interface Props {
  tiles: QuickStartTile[]
  onPress: (tile: QuickStartTile) => void
}

/**
 * The Practice tab's "ways to practise": white 18pt tiles, two per line on
 * phones and four across from medium up, each led by its own icon. One button
 * per tile with a spoken "Title, subtitle" name, at least 88 tall and growing
 * with Dynamic Type. Never the maroon fill: the mock holds the screen's one
 * primary action. A disabled tile (target still loading) is announced as such
 * and ignores taps.
 */
export function QuickStartRow({ tiles, onPress }: Props) {
  return (
    <View testID="practice-quick-start" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {tiles.map(tile => <Tile key={tile.key} tile={tile} onPress={() => onPress(tile)} />)}
    </View>
  )
}

function Tile({ tile, onPress }: { tile: QuickStartTile; onPress: () => void }) {
  const { theme: t } = useTheme()
  // Each touch plays the icon once more.
  const [plays, setPlays] = useState(0)
  return (
    <PressableScale
      onPress={onPress}
      onPressIn={() => setPlays(n => n + 1)}
      disabled={tile.disabled}
      aria-disabled={tile.disabled}
      accessibilityRole="button"
      accessibilityLabel={`${tile.title}, ${tile.subtitle}`}
      style={({ pressed, focused }) => [
        {
          flexGrow: 1, flexBasis: 140, minHeight: 88, gap: spacing.sm,
          padding: spacing.lg, borderRadius: radius.group, borderCurve: 'continuous',
          backgroundColor: pressed ? t.surface2 : t.surface,
        },
        focusRing(t.focusRing, focused),
      ]}
    >
      <View {...decorative}>
        <AppIcon name={tile.key} size={28} color={tile.muted ? t.textTertiary : undefined} playKey={plays} />
      </View>
      <View style={{ gap: 2 }}>
        <Text role="headline" color={tile.muted ? t.textSecondary : t.textPrimary} maxFontSizeMultiplier={1.6}>
          {tile.title}
        </Text>
        <Text role="footnote" color={t.textSecondary} numberOfLines={2} maxFontSizeMultiplier={2}>
          {tile.subtitle}
        </Text>
      </View>
    </PressableScale>
  )
}
