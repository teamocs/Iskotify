import { useCallback, useState } from 'react'

const NONE: ReadonlySet<number> = new Set()

/** The questions (by index) a student marked to come back to in one run. */
export function useReviewMarks() {
  const [marked, setMarked] = useState<ReadonlySet<number>>(NONE)
  const toggleMark = useCallback((idx: number) => setMarked(prev => {
    const next = new Set(prev)
    if (!next.delete(idx)) next.add(idx)
    return next
  }), [])
  /** Replace them all: a resumed run's marks, or none for a new attempt. */
  const resetMarks = useCallback((idxs: readonly number[] = []) => setMarked(new Set(idxs)), [])
  return { marked, toggleMark, resetMarks }
}
