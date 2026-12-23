import { updatedAgo } from '../updatedAgo'

const MIN = 60_000

it.each([
  [0, 'Updated just now'],
  [59_000, 'Updated just now'],
  [2 * MIN, 'Updated 2 min ago'],
  [59 * MIN, 'Updated 59 min ago'],
  [60 * MIN, 'Updated 1 hr ago'],
  [23 * 60 * MIN, 'Updated 23 hr ago'],
  [24 * 60 * MIN, 'Updated 1 day ago'],
  [72 * 60 * MIN, 'Updated 3 days ago'],
  [-5 * MIN, 'Updated just now'],
])('%d ms ago reads "%s"', (ago, text) => {
  expect(updatedAgo(1_000_000_000, 1_000_000_000 + ago)).toBe(text)
})
