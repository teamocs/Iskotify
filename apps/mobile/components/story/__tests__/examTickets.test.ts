import { examTickets } from '../examTickets'
import { OFFLINE_EXAMS } from '../../../data/offlineExams'
import { isRealExamAcronym } from '../../../utils/targetExams'

const PH = 8 * 3_600_000
const NOW = Date.parse('2026-12-23T01:00:00Z') // 9 AM in Manila
const listing = (slug: string, exam_date: string | null) => ({ slug, title: slug, exam_date })
const pick = (slug: string) => ({ slug, title: slug.toUpperCase() })

describe('examTickets', () => {
  it('counts whole Manila days to a date that is ahead', () => {
    const [t] = examTickets([pick('pupcet')], [listing('pupcet', '2027-01-17')], NOW, PH)
    expect(t).toMatchObject({ days: 25, date: 'January 17, 2027' })
  })

  it('just after midnight in Manila it is already the new day', () => {
    const [t] = examTickets([pick('a')], [listing('a', '2026-12-24')], Date.parse('2026-12-23T16:30:00Z'), PH)
    expect(t!.days).toBe(0)
  })

  it('never counts to a date that has passed, is missing or cannot be read', () => {
    const rows = [listing('past', '2026-08-01'), listing('none', null), listing('bad', 'August')]
    for (const t of examTickets([pick('past'), pick('none'), pick('bad'), pick('unlisted')], rows, NOW, PH)) {
      expect(t).toMatchObject({ days: null, date: null })
    }
  })

  it('puts the nearest date first and keeps the rest in the order picked', () => {
    const rows = [listing('far', '2027-06-01'), listing('near', '2027-01-02')]
    expect(examTickets([pick('x'), pick('far'), pick('y'), pick('near')], rows, NOW, PH).map(t => t.slug))
      .toEqual(['near', 'far', 'x', 'y'])
  })

  it('two campuses with the same exam are one ticket that names both', () => {
    const picks = [
      { slug: 'upcat', title: 'UPCAT', detail: 'UP Diliman' },
      { slug: 'ustet', title: 'USTET', detail: 'UST' },
      { slug: 'upcat', title: 'UPCAT', detail: 'UP Manila' },
    ]
    expect(examTickets(picks, [], NOW, PH).map(t => [t.slug, t.detail]))
      .toEqual([['upcat', 'UP Diliman, UP Manila'], ['ustet', 'UST']])
  })

  it('reads a timestamp by its calendar date', () => {
    const [t] = examTickets([pick('a')], [listing('a', '2027-01-17T00:00:00+00:00')], NOW, PH)
    expect(t!.days).toBe(25)
  })
})

describe('the bundled exam list', () => {
  it('has unique schools, each with a real exam', () => {
    expect(new Set(OFFLINE_EXAMS.map(e => e.schoolId)).size).toBe(OFFLINE_EXAMS.length)
    for (const e of OFFLINE_EXAMS) expect(isRealExamAcronym(e.examAcronym)).toBe(true)
  })
})
