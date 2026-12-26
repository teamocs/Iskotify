import type { AppIconName } from '../icons/names'

// First match wins, so the narrower words come first: "Mental Ability (Non-Verbal)"
// is not language, "Social Science" is not science, "Numerical Reasoning" is maths.
const RULES: readonly (readonly [RegExp, AppIconName])[] = [
  [/abstract|\bmental|spatial|non-verbal/i, 'mental'],
  [/social|politic|general (info|knowledge)|current events|history|values/i, 'general'],
  [/math|algebra|geometry|calculus|statistic|arithmetic|numer|quantitative/i, 'math'],
  [/scien|biolog|chemi|physic/i, 'science'],
  [/reading|comprehension|literature/i, 'reading'],
  [/language|english|filipino|grammar|verbal|vocabulary|writing/i, 'language'],
  [/logic|reasoning|aptitude/i, 'mental'],
]

/** A subject's own icon, by its name. Anything we don't know is a book. */
export function subjectIcon(name: string): AppIconName {
  return RULES.find(([words]) => words.test(name))?.[1] ?? 'book'
}
