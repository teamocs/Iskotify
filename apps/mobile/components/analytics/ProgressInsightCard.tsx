import { View } from 'react-native'
import { router } from 'expo-router'
import { useTheme } from '../../theme/ThemeContext'
import { spacing } from '../../theme/tokens'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Text } from '../ui/Text'
import { heading } from '../ui/a11y'
import type { ProgressInsight } from '../../utils/progressInsight'

/** Right under the exam rings: what the numbers point to, and the one button that acts on it. */
export function ProgressInsightCard({ insight }: { insight: ProgressInsight }) {
  const { theme: t } = useTheme()
  return (
    <Card testID="progress-insight" style={{ borderWidth: 0 }}>
      <View style={{ gap: spacing.md }}>
        <View style={{ gap: spacing.xs }}>
          <Text role="title3" {...heading(2)}>{insight.title}</Text>
          <Text role="subheadline" color={t.textSecondary}>{insight.body}</Text>
        </View>
        <Button label={insight.actionLabel} size="lg" fullWidth onPress={() => router.push(insight.href as never)} />
      </View>
    </Card>
  )
}
