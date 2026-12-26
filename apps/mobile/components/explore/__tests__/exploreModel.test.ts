import {
  exploreColumns,
  daysUntilDate,
  dateUrgency,
  matchBadge,
  tileYear,
  dateSteps,
  nextDateStep,
  SECTION_SEARCH,
} from '../exploreModel'

const DAY = 86_400_000
// Noon local time so day arithmetic never straddles midnight.
const NOW = new Date(2026, 8, 26, 12, 0, 0).getTime()

describe('exploreColumns', () => {
  it('is one column on phones, two on tablets, three on desktop', () => {
    expect(exploreColumns('compact')).toBe(1)
    expect(exploreColumns('medium')).toBe(2)
    expect(exploreColumns('expanded')).toBe(3)
  })
})

describe('daysUntilDate', () => {
  it('returns null when there is no date', () => {
    expect(daysUntilDate(null, NOW)).toBeNull()
    expect(daysUntilDate(undefined, NOW)).toBeNull()
  })

  it('counts whole calendar days ahead', () => {
    expect(daysUntilDate(NOW + 3 * DAY, NOW)).toBe(3)
    expect(daysUntilDate(NOW, NOW)).toBe(0)
  })

  it('is negative once the date has passed', () => {
    expect(daysUntilDate(NOW - 2 * DAY, NOW)).toBe(-2)
  })
})

describe('dateUrgency', () => {
  it('has nothing to say about a far-off or missing date', () => {
    expect(dateUrgency(null, NOW)).toBeNull()
    expect(dateUrgency(NOW + 90 * DAY, NOW)).toBeNull()
  })

  it('says Today / Tomorrow in the danger tone', () => {
    expect(dateUrgency(NOW, NOW)).toEqual({ label: 'Today', tone: 'danger' })
    expect(dateUrgency(NOW + DAY, NOW)).toEqual({ label: 'Tomorrow', tone: 'danger' })
  })

  it('warns within a week, and stays neutral within a month', () => {
    expect(dateUrgency(NOW + 5 * DAY, NOW)).toEqual({ label: 'In 5 days', tone: 'warning' })
    expect(dateUrgency(NOW + 20 * DAY, NOW)).toEqual({ label: 'In 20 days', tone: 'neutral' })
  })

  it('marks a passed date calmly, never in red', () => {
    expect(dateUrgency(NOW - 3 * DAY, NOW)).toEqual({ label: 'Passed', tone: 'neutral' })
  })
})

describe('tileYear', () => {
  it('is silent when the month and day say enough', () => {
    expect(tileYear(NOW + 60 * DAY, NOW)).toBeNull()
    expect(tileYear(NOW - 60 * DAY, NOW)).toBeNull()
    // Next January is still the next one.
    expect(tileYear(new Date(2027, 0, 10, 12).getTime(), NOW)).toBeNull()
  })

  it('names the year of a day about a year off, or one that passed in another year', () => {
    expect(tileYear(NOW + 360 * DAY, NOW)).toBe(2027)
    expect(tileYear(new Date(2025, 9, 20, 12).getTime(), NOW)).toBe(2025)
  })
})

describe('dateSteps and nextDateStep', () => {
  it('keeps only the dates the catalog holds, in order: apply, exam, results', () => {
    expect(dateSteps({ deadline: null, examDate: null, resultsDate: null })).toEqual([])
    expect(dateSteps({ deadline: NOW, examDate: null, resultsDate: NOW + DAY }).map(s => s.key)).toEqual(['apply', 'results'])
    expect(dateSteps({ deadline: NOW, examDate: NOW, resultsDate: NOW }).map(s => s.key)).toEqual(['apply', 'exam', 'results'])
  })

  it('the next step is the soonest still ahead (today counts); none when all have passed', () => {
    const steps = dateSteps({ deadline: NOW - 5 * DAY, examDate: NOW + 9 * DAY, resultsDate: NOW + 90 * DAY })
    expect(nextDateStep(steps, NOW)?.key).toBe('exam')
    expect(nextDateStep(dateSteps({ deadline: NOW, examDate: NOW + DAY, resultsDate: null }), NOW)?.key).toBe('apply')
    expect(nextDateStep(steps, NOW + 200 * DAY)).toBeNull()
    expect(nextDateStep([], NOW)).toBeNull()
  })
})

describe('matchBadge', () => {
  it('maps scholarship match statuses to a labelled tone (text carries the meaning)', () => {
    expect(matchBadge('eligible')).toEqual({ label: 'Eligible', tone: 'success' })
    expect(matchBadge('maybe')).toEqual({ label: 'Maybe eligible', tone: 'warning' })
    expect(matchBadge('ineligible')).toEqual({ label: 'Not eligible', tone: 'neutral' })
  })

  it('shows nothing when eligibility is unknown', () => {
    expect(matchBadge('unknown')).toBeNull()
  })
})

describe('SECTION_SEARCH', () => {
  it('gives every searchable section a distinct accessible name', () => {
    const names = Object.values(SECTION_SEARCH).map(s => s.label)
    expect(new Set(names).size).toBe(names.length)
    expect(SECTION_SEARCH.universities.label).toBe('Search schools and exams')
    expect(SECTION_SEARCH.scholarships.label).toBe('Search scholarships')
  })
})

describe('practiceScoreBadge: a fact, never a verdict', () => {
  const { practiceScoreBadge } = require('../exploreModel')
  it('names the best mock, else practice accuracy, else nothing', () => {
    expect(practiceScoreBadge(42, 90)).toEqual({ label: 'Best mock 42%', tone: 'neutral' })
    expect(practiceScoreBadge(undefined, 90)).toEqual({ label: 'Practice accuracy 90%', tone: 'neutral' })
    expect(practiceScoreBadge(undefined, undefined)).toBeNull()
  })
  it('is the same neutral tone at every value', () => {
    const tones = new Set([0, 20, 49, 50, 74, 75, 100].map(v => practiceScoreBadge(v, undefined)!.tone))
    expect([...tones]).toEqual(['neutral'])
  })
})
