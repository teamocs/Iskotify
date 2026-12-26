import { subjectIcon } from '../subjectIcon'

describe('subjectIcon', () => {
  it.each([
    ['Mathematics', 'math'],
    ['Algebra', 'math'],
    ['Numerical Ability & Advanced Mathematics', 'math'],
    ['Science', 'science'],
    ['Biology', 'science'],
    ['General Science', 'science'],
    ['Environmental Science', 'science'],
    ['Social Science', 'general'],
    ['General Information', 'general'],
    ['Reading Comprehension', 'reading'],
    ['Language Proficiency (English & Filipino)', 'language'],
    ['Language Proficiency', 'language'],
    ['Verbal Analogy & English Proficiency', 'language'],
    ['Abstract Reasoning', 'mental'],
    // The word is inside a longer one here: only a non-verbal test is mental.
    ['Mental Ability (Spatial, Non-Verbal)', 'mental'],
    ['Abstract/Non-Verbal Reasoning', 'mental'],
    ['Mental Ability / General Intelligence', 'mental'],
    ['Home Economics', 'book'],
  ])('%s: %s', (name, icon) => {
    expect(subjectIcon(name)).toBe(icon)
  })
})
