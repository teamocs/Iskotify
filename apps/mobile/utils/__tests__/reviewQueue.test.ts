import { reviewQueue } from '../reviewQueue'

const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

describe('reviewQueue', () => {
  it('keeps the served order while nothing is graded Again', () => {
    expect(reviewQueue(ids, ['good', 'hard', 'easy'])).toEqual(ids)
  })
  it('brings an Again card back after five others', () => {
    expect(reviewQueue(ids, ['again'])).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'a', 'g', 'h'])
  })
  it('brings it back last when fewer are left', () => {
    expect(reviewQueue(['a', 'b'], ['good', 'again'])).toEqual(['a', 'b', 'b'])
  })
  it('keeps bringing it back until it is graded something else', () => {
    expect(reviewQueue(['a'], ['again', 'again', 'good'])).toEqual(['a', 'a', 'a'])
  })
})
