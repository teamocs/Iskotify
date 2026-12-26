import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { AppIcon, type AppIconProps } from './AppIcon'
import type { AppIconName } from './names'

/** A Lineicons utility glyph, or the name of one of our own icons. */
export type IconSource = Parameters<typeof Lineicons>[0]['icon'] | AppIconName

interface Props extends Pick<AppIconProps, 'play' | 'playKey'> {
  icon: IconSource
  size: number
  color: string
}

/** Draws either kind, so shared parts (rows, tiles, buttons, tabs) take one `icon` prop. */
export function Glyph({ icon, size, color, play, playKey }: Props) {
  if (typeof icon === 'string') return <AppIcon name={icon} size={size} color={color} play={play} playKey={playKey} />
  return <Lineicons icon={icon} size={size} color={color} />
}
