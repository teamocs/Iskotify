import { useCallback, useRef, useState } from 'react'
import type { LayoutChangeEvent } from 'react-native'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import type { ScreenScroller } from '../ui/Screen'

/**
 * A results page's "Review N answers": opens the review and brings it into
 * view. The button sits under the score and the review further down, so opening
 * it alone would look like nothing had happened.
 */
export function useReviewReveal() {
  const scrollRef = useRef<ScreenScroller>(null)
  const top = useRef(0)
  const reduced = useReducedMotion()
  const [revealed, setRevealed] = useState(false)
  const onReviewLayout = useCallback((e: LayoutChangeEvent) => { top.current = e.nativeEvent.layout.y }, [])
  const reveal = useCallback(() => {
    setRevealed(true)
    scrollRef.current?.scrollTo(top.current, !reduced)
  }, [reduced])
  const reset = useCallback(() => setRevealed(false), [])
  return { scrollRef, onReviewLayout, reveal, revealed, reset }
}
