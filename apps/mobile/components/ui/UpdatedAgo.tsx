import { useTheme } from '../../theme/ThemeContext'
import { useUpdatedAgo } from '../../hooks/useUpdatedAgo'
import { Text } from './Text'

/** The quiet line at the foot of a page that says how fresh its data is. */
export function UpdatedAgo() {
  const { theme: t } = useTheme()
  const text = useUpdatedAgo()
  if (!text) return null
  return <Text role="caption" color={t.textSecondary} style={{ textAlign: 'center' }}>{text}</Text>
}
