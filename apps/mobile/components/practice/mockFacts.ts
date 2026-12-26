// The one-line rules a mock starts with. Built from the exam's own data: the
// deduction is a field, and "No calculator" shows only when the exam's note says so.

const NO_CALCULATOR = /\bno calculators?\b|\bcalculators? (?:(?:is|are|use is) )?(?:strictly )?(?:prohibited|not allowed|not permitted|banned)\b/i

export interface MockRules {
  /** "Wrong −0.25 · Blank 0 · No calculator" */
  text: string
  /** The same in words, for screen readers. */
  spoken: string
}

export function mockRules(bp: { hasGuessingPenalty: boolean; guessingPenalty: number; mechanicsNote: string }): MockRules | null {
  const parts: { text: string; spoken: string }[] = []
  if (bp.hasGuessingPenalty) {
    parts.push({ text: `Wrong −${bp.guessingPenalty}`, spoken: `A wrong answer takes off ${bp.guessingPenalty}.` })
    parts.push({ text: 'Blank 0', spoken: 'A blank counts as 0.' })
  }
  if (NO_CALCULATOR.test(bp.mechanicsNote)) parts.push({ text: 'No calculator', spoken: 'No calculator.' })
  if (parts.length === 0) return null
  return { text: parts.map(p => p.text).join(' · '), spoken: parts.map(p => p.spoken).join(' ') }
}

/** "4 sections", "2 of 3 sections ready", "4 sections, each with its own clock". */
export function structureSummary(total: number, ready: number, sectionBlocked: boolean): string {
  const count = ready < total ? `${ready} of ${total} sections ready` : `${total} section${total === 1 ? '' : 's'}`
  return sectionBlocked && total > 1 ? `${count}, each with its own clock` : count
}
