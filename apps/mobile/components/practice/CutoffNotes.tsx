import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { spacing } from '../../theme/tokens'
import { Text } from '../ui/Text'

/** Past cut-offs per course, always under the line that says what they are not. */
export function CutoffNotes({ notes }: { notes: readonly { courseCluster: string; note: string }[] }) {
  const { theme: t } = useTheme()
  return (
    <View style={{ gap: spacing.md }}>
      <Text role="footnote" color={t.textSecondary}>Historical figures for context, not a prediction</Text>
      {notes.map((cn, i) => (
        <View key={`${cn.courseCluster}-${i}`} style={{ gap: 2 }}>
          <Text role="headline">{cn.courseCluster}</Text>
          <Text role="footnote" color={t.textSecondary}>{cn.note}</Text>
        </View>
      ))}
    </View>
  )
}
