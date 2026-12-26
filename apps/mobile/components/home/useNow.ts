import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

/**
 * The time at this render. The tab stays mounted overnight, so the app coming
 * back to the front renders again: yesterday's dates must not stay on Today.
 */
export function useNow(): number {
  const [, wake] = useState(0)
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s === 'active') wake(n => n + 1) })
    return () => sub.remove()
  }, [])
  return Date.now()
}
