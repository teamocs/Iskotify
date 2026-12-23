import type { Grade } from './srs'

/** How many other cards come before one graded Again is shown again. */
export const AGAIN_GAP = 5

/**
 * The order a review runs in: the served cards, with each card graded Again
 * coming back after AGAIN_GAP others (or last, when fewer are left). The
 * grades so far are given in order, one per place in the queue, so taking the
 * last grade back also takes back the return it caused.
 */
export function reviewQueue(ids: readonly string[], grades: readonly Grade[]): string[] {
  const queue = [...ids]
  grades.forEach((grade, i) => {
    const id = queue[i]
    if (grade === 'again' && id !== undefined) queue.splice(Math.min(queue.length, i + 1 + AGAIN_GAP), 0, id)
  })
  return queue
}
