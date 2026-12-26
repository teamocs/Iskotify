import { ringArcs } from '../sectionRing'

describe('ringArcs', () => {
  it('gives each section its share of the ring, filled by its own score, with gaps that add up', () => {
    const arcs = ringArcs([{ correct: 5, total: 10 }, { correct: 0, total: 5 }, { correct: 5, total: 5 }], 430, 10)
    expect(arcs.map(a => a.length)).toEqual([200, 100, 100])
    expect(arcs.map(a => a.filled)).toEqual([100, 0, 100])
    expect(arcs[0]!.startDeg).toBeCloseTo((5 / 430) * 360)
    expect(arcs[2]!.startDeg).toBeCloseTo((325 / 430) * 360)
  })
  it('one section is the whole ring, with no gap', () => {
    expect(ringArcs([{ correct: 1, total: 4 }], 400, 10)).toEqual([{ startDeg: 0, length: 400, filled: 100 }])
  })
  it('draws nothing for a section with no questions', () => {
    expect(ringArcs([{ correct: 0, total: 0 }], 400, 10)).toEqual([])
  })
})
