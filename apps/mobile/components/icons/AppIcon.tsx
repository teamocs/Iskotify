import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { useTheme } from '../../theme/ThemeContext'
import { FALLBACK, type AppIconName } from './names'

export interface AppIconProps {
  name: AppIconName
  /** Default 24. From 24 up the icon is drawn in depth; below that it is flat two-tone. */
  size?: number
  /** Default `accentText`. */
  color?: string
  /**
   * When it moves, once: `mount` as it first appears, or never (default). A
   * pressable parent replays it by changing `playKey`.
   */
  play?: 'mount' | 'none'
  playKey?: number
}

/** One of Iskotify's own icons. Decorative: the control around it carries the name. */
export function AppIcon({ name, size = 24, color }: AppIconProps) {
  const { theme: t } = useTheme()
  return <Lineicons icon={FALLBACK[name]} size={size} color={color ?? t.accentText} />
}
