import { useEffect, useRef } from 'react'
import { AccessibilityInfo, Platform, findNodeHandle, type Text } from 'react-native'

/** For the heading that takes focus: reachable by code, never a Tab stop, no ring. */
export const stageFocusProps = (Platform.OS === 'web'
  ? { tabIndex: -1 }
  : {}) as Record<string, unknown>

/**
 * Moves the screen reader (and, on web, the keyboard) to a stage's heading when
 * it appears. The button that was pressed has gone, so focus would otherwise be
 * lost. `null` leaves focus alone.
 */
export function useStageFocus(scene: number | null) {
  const ref = useRef<Text>(null)
  useEffect(() => {
    if (scene === null) return
    const id = setTimeout(() => {
      if (!ref.current) return
      if (Platform.OS === 'web') {
        const el = ref.current as unknown as HTMLElement
        el.style.outline = 'none'
        el.focus({ preventScroll: true })
        return
      }
      const node = findNodeHandle(ref.current)
      if (node) AccessibilityInfo.setAccessibilityFocus(node)
    }, 150)
    return () => clearTimeout(id)
  }, [scene])
  return ref
}
