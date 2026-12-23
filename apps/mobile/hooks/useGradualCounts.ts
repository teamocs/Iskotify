import { useCallback, useEffect, useState } from 'react'

/** How many items join the page per frame: few enough that a cheap phone keeps up. */
const PER_FRAME = 5

/**
 * How many items of each open list to draw right now. A long list drawn in one
 * go froze the page (about 2.4 s for a full mock's 240 answers on a CPU slowed
 * six times), so the lists fill one after the other, a few items per frame.
 * What is already drawn stays drawn, until `forget` (the list was closed).
 *
 * `totals` holds the size of every OPEN list, in page order.
 */
export function useGradualCounts(totals: Readonly<Record<string, number>>) {
  const [drawn, setDrawn] = useState<Record<string, number>>({})

  const counts: Record<string, number> = {}
  let filling: string | undefined
  for (const [name, total] of Object.entries(totals)) {
    // The first list still filling shows something at once; those after it wait their turn.
    const atLeast = filling === undefined ? PER_FRAME : 0
    counts[name] = Math.min(total, Math.max(drawn[name] ?? 0, atLeast))
    if (filling === undefined && counts[name]! < total) filling = name
  }
  // Remember everything on the page, so a list opening above never empties one below.
  if (Object.entries(counts).some(([name, n]) => n > (drawn[name] ?? 0))) setDrawn({ ...drawn, ...counts })
  const next = filling === undefined ? 0 : counts[filling]! + PER_FRAME

  useEffect(() => {
    if (filling === undefined) return
    const id = requestAnimationFrame(() => setDrawn(prev => ({ ...prev, [filling]: next })))
    return () => cancelAnimationFrame(id)
  }, [filling, next])

  const forget = useCallback((name: string) => setDrawn(({ [name]: _closed, ...rest }) => rest), [])
  return { counts, forget }
}
