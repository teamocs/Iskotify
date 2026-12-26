import { View } from 'react-native'
import { spacing } from '../../theme/tokens'
import { useTheme } from '../../theme/ThemeContext'
import { AMBER, FLAT } from './kuyaParts'

/** Which scene this is, as the logo's flat diamonds. */
export function StoryDots({ current, total }: { current: number; total: number }) {
  const { theme: t } = useTheme()
  return (
    <View accessible accessibilityLabel={`${current} of ${total}`} style={{ flexDirection: 'row', gap: spacing.sm }}>
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={{ width: 10, height: 10, opacity: i + 1 === current ? 1 : 0.45, transform: [{ scaleX: 1.3 }, { scaleY: 1.3 * FLAT }] }}
        >
          <View style={{ flex: 1, backgroundColor: i + 1 === current ? AMBER : t.textInverse, transform: [{ rotate: '45deg' }] }} />
        </View>
      ))}
    </View>
  )
}
