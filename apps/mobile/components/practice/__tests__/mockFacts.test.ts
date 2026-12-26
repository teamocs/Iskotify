import { mockRules, structureSummary } from '../mockFacts'

const bp = (over: object = {}) => ({ hasGuessingPenalty: false, guessingPenalty: 0.25, mechanicsNote: '', ...over })

describe('mockRules', () => {
  it('states the deduction once, from the exam data, with a spoken version', () => {
    expect(mockRules(bp({ hasGuessingPenalty: true, mechanicsNote: 'A wrong answer deducts 0.25. Calculator prohibited.' }))).toEqual({
      text: 'Wrong −0.25 · Blank 0 · No calculator',
      spoken: 'A wrong answer takes off 0.25. A blank counts as 0. No calculator.',
    })
  })
  it('claims nothing the exam does not say', () => {
    expect(mockRules(bp())).toBeNull()
    expect(mockRules(bp({ mechanicsNote: 'Four 45-minute subtests.' }))).toBeNull()
    expect(mockRules(bp({ mechanicsNote: 'A calculator is allowed.' }))).toBeNull()
    expect(mockRules(bp({ mechanicsNote: 'The calculator is not prohibited.' }))).toBeNull()
  })
  it.each(['Calculator strictly prohibited (pencil only).', 'No calculators.', 'Calculators are not allowed.'])('reads "%s"', mechanicsNote => {
    expect(mockRules(bp({ mechanicsNote }))!.text).toBe('No calculator')
  })
})

describe('structureSummary', () => {
  it.each([
    [4, 4, false, '4 sections'],
    [1, 1, true, '1 section'],
    [3, 2, false, '2 of 3 sections ready'],
    [4, 4, true, '4 sections, each with its own clock'],
  ])('%i sections, %i ready, locked %s: "%s"', (total, ready, blocked, words) => {
    expect(structureSummary(total, ready, blocked)).toBe(words)
  })
})
