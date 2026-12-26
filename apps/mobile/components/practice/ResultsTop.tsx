import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { spacing } from '../../theme/tokens'
import { Text } from '../ui/Text'
import { heading } from '../ui/a11y'

interface Props {
  title: string
  /** One fact the score itself does not show. */
  lead?: string
  /** The score card. */
  children: ReactNode
  /** What to do next, right under the score: one primary, then one quieter. */
  actions: ReactNode
}

/** How every results page opens: a short close, the score, and the next step under it. */
export function ResultsTop({ title, lead, children, actions }: Props) {
  const { theme: t } = useTheme()
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ gap: spacing.xs }}>
        <Text role="title1" {...heading(1)} maxFontSizeMultiplier={1.6}>{title}</Text>
        {lead ? <Text role="body" color={t.textSecondary}>{lead}</Text> : null}
      </View>
      {children}
      <View style={{ gap: spacing.sm }}>{actions}</View>
    </View>
  )
}
