/**
 * The questions a results review lists: only the ones that count (reached), each
 * with its own number in the run, and the answers re-keyed to that shorter list.
 * A run handed in early must not open questions nobody saw: they stay fresh.
 */
export function reachedForReview<Q>(
  questions: readonly Q[],
  answers: Readonly<Record<number, number>>,
  counts: (i: number) => boolean,
): { listed: { q: Q; number: number }[]; answers: Record<number, number> } {
  const listed: { q: Q; number: number }[] = []
  const kept: Record<number, number> = {}
  questions.forEach((q, i) => {
    if (!counts(i)) return
    const a = answers[i]
    if (a !== undefined) kept[listed.length] = a
    listed.push({ q, number: i + 1 })
  })
  return { listed, answers: kept }
}
