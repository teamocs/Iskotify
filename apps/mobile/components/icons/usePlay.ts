import { useCallback, useState } from 'react'

/** A `playKey` that changes each time `on` becomes true (a tab being picked), not on first render. */
export function usePlayWhen(on: boolean): number {
  const [seen, setSeen] = useState({ on, key: 0 })
  if (seen.on !== on) setSeen({ on, key: on ? seen.key + 1 : seen.key })
  return seen.key
}

/** A `playKey` that changes with every press, and the handler to give the control. */
export function usePlayOnPress(onPress: () => void): [playKey: number, press: () => void] {
  const [key, setKey] = useState(0)
  const press = useCallback(() => {
    setKey(k => k + 1)
    onPress()
  }, [onPress])
  return [key, press]
}
