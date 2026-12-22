import { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

/** How often a running practice clock is saved, so a crash or reload gives back at most this much. */
export const CLOCK_SAVE_MS = 30_000

/**
 * Stops a practice clock while the app is in the background (or its browser tab
 * is hidden). `onReturn` gets the time away, to move the end time and the
 * question timer on by it. Only for practice runs: a mock exam's clock keeps
 * running, like the real one.
 *
 * - `paused`: the screen stops its countdown.
 * - `saveTick`: changes on every pause and return and each CLOCK_SAVE_MS while
 *   running. The screen saves the run again when it does, because a stopped
 *   clock counts from the last save (thawRun).
 */
export function usePausableClock(active: boolean, onReturn: (awayMs: number) => void): { paused: boolean; saveTick: number } {
  const [paused, setPaused] = useState(false)
  const [saveTick, setSaveTick] = useState(0)
  const onReturnRef = useRef(onReturn)
  useEffect(() => { onReturnRef.current = onReturn })

  useEffect(() => {
    if (!active) return
    let since: number | null = null
    const save = () => setSaveTick(n => n + 1)
    const onChange = (state: string) => {
      if (state === 'background' && since == null) {
        since = Date.now()
        setPaused(true)
        save()
      } else if (state === 'active' && since != null) {
        const away = Date.now() - since
        since = null
        onReturnRef.current(away)
        setPaused(false)
        save()
      }
    }
    const sub = AppState.addEventListener('change', onChange)
    onChange(AppState.currentState) // a run can start while its tab is already hidden
    const beat = setInterval(() => { if (since == null) save() }, CLOCK_SAVE_MS)
    return () => { sub.remove(); clearInterval(beat); setPaused(false) }
  }, [active])

  return { paused, saveTick }
}
