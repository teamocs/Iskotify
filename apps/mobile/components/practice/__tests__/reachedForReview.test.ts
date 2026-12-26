import { reachedForReview } from '../runner/reachedForReview'

it('lists only what counts, under its own number, with the answers moved along', () => {
  const { listed, answers } = reachedForReview(['a', 'b', 'c', 'd'], { 0: 2, 3: 1 }, i => i !== 1)
  expect(listed).toEqual([{ q: 'a', number: 1 }, { q: 'c', number: 3 }, { q: 'd', number: 4 }])
  expect(answers).toEqual({ 0: 2, 2: 1 })
})
