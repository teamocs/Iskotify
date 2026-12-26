import { progressInsight, type ProgressInsightInput } from '../progressInsight'
import { trendSummary, trendChartLabel } from '../trendSummary'

const base: ProgressInsightInput = { scope: 'overall', subjects: [], missedTopics: [], focusSlugs: [] }
const subject = (name: string, pct: number | null) => ({ id: `s-${name.toLowerCase()}`, name, pct })
const missed = (label: string, linked = true) => ({
  label, wrongCount: 6, skipCount: 1, destination: linked ? { type: 'topic', topicId: 't1', listingSlug: 'acet' } : null,
}) as unknown as ProgressInsightInput['missedTopics'][number]

describe('progressInsight', () => {
  const subjects = [subject('Science', 40), subject('Mathematics', 70), subject('Filipino', null)]

  it('names the lowest practised subject', () => {
    const i = progressInsight({ ...base, subjects, missedTopics: [missed('Fractions')] })
    expect(i).toMatchObject({ title: 'Science is your lowest subject', actionLabel: 'Practice Science', href: '/subjects/s-science' })
    expect(i?.body).toBe('40% correct in your latest answers.')
  })

  it('drills the UPCAT subtest only for a student who takes UPCAT', () => {
    expect(progressInsight({ ...base, subjects, focusSlugs: ['upcat'] })?.href).toBe('/practice/upcat/Science?mode=quick')
    expect(progressInsight({ ...base, subjects, focusSlugs: ['acet'] })?.href).toBe('/subjects/s-science')
  })

  it('does not call the only practised subject the lowest', () => {
    expect(progressInsight({ ...base, subjects: [subject('Science', 40), subject('Filipino', null)] })?.title).toBe('Science is at 40%')
  })

  it('falls back to the topic missed most that can be opened', () => {
    expect(progressInsight({ ...base, missedTopics: [missed('Old', false), missed('Fractions')] })).toEqual({
      title: 'You miss Fractions most often', body: '6 wrong, 1 skipped.',
      actionLabel: 'Review Fractions', href: '/practice/t1?listingSlug=acet',
    })
  })

  it('says what is missing when there is too little to go on, and stays quiet for one exam', () => {
    expect(progressInsight(base)?.actionLabel).toBe('Keep practicing')
    expect(progressInsight({ ...base, scope: 'acet', subjects })).toBeNull()
  })
})

// Nothing measured says which set helps most, so the copy never claims it.
it('never promises what a set will do', () => {
  const all = [
    progressInsight(base),
    progressInsight({ ...base, subjects: [subject('Science', 40)] }),
    progressInsight({ ...base, subjects: [subject('Science', 40), subject('Mathematics', 70)] }),
    progressInsight({ ...base, missedTopics: [missed('Fractions')] }),
  ]
  for (const i of all) expect(i?.body).not.toMatch(/helps/)
})

describe('trendSummary', () => {
  const week = (d: number, accuracy: number | null) => ({ weekStart: new Date(2026, 7, d).getTime(), accuracy, sessionCount: accuracy === null ? 0 : 1 })

  it('gives the first and latest practised week', () => {
    expect(trendSummary([week(1, null), week(8, 50), week(15, null), week(22, 64)])).toBe('50% to 64%, Aug 8 to Aug 22')
    expect(trendSummary([week(1, null), week(8, 50)])).toBe('50% in the week of Aug 8')
    expect(trendSummary([week(1, null)])).toBe('No activity yet')
  })

  it('reads the chart as one phrase', () => {
    expect(trendChartLabel([week(1, null), week(8, 50)])).toBe('Weekly accuracy trend, latest 50%, 1 of 2 weeks with practice')
  })
})
