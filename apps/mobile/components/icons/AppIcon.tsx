import { useCallback, useEffect, useRef, useState } from 'react'
import { usePlatformCapabilities } from '../../hooks/usePlatformCapabilities'
import { useTheme } from '../../theme/ThemeContext'
import { IconArt } from './IconArt'
import type { AppIconName } from './names'
import { PlayingIcon } from './PlayingIcon'

export interface AppIconProps {
  name: AppIconName
  /** Default 24. From 24 up the icon is drawn in depth; below that it is flat two-tone. */
  size?: number
  /** Default `accentText`. */
  color?: string
  /**
   * When it moves, once: `mount` as it first appears, or never (default). A
   * pressable parent replays it by changing `playKey` (see usePlay.ts).
   */
  play?: 'mount' | 'none'
  playKey?: number
}

/** One of Iskotify's own icons. Decorative: the control around it carries the name. */
export function AppIcon({ name, size = 24, color, play = 'none', playKey }: AppIconProps) {
  const { theme: t } = useTheme()
  const art = { name, size, color: color ?? t.accentText }
  // An icon nobody can play is only a drawing: no state, no subscription.
  if (play === 'none' && playKey === undefined) return <IconArt {...art} />
  return <PlayableIcon {...art} play={play} playKey={playKey} />
}

function PlayableIcon({ play, playKey, ...art }: Required<Pick<AppIconProps, 'name' | 'size' | 'color' | 'play'>> & { playKey?: number }) {
  const { reduceMotion } = usePlatformCapabilities()
  /** Which run is playing; 0 while still. */
  const [run, setRun] = useState(0)
  const runs = useRef(0)
  const greeted = useRef(false)
  const lastKey = useRef(playKey)

  useEffect(() => {
    // Reduce Motion reads as on until the device answers, so `mount` waits for
    // the answer; a press made under it is simply spent.
    const greet = play === 'mount' && !greeted.current && !reduceMotion
    const asked = lastKey.current !== playKey
    lastKey.current = playKey
    if (reduceMotion || !(greet || asked)) return
    greeted.current = true
    runs.current += 1
    setRun(runs.current)
  }, [play, playKey, reduceMotion])

  const onDone = useCallback(() => setRun(0), [])
  if (!run || reduceMotion) return <IconArt {...art} />
  return <PlayingIcon {...art} run={run} onDone={onDone} />
}
