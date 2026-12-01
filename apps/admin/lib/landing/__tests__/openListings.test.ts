import { describe, it, expect } from 'vitest'
import type { Listing } from '@iskotify/utils'
import { filterOpenListings } from '../openListings'

function listing(overrides: Partial<Listing>): Listing {
  return {
    id: '1',
    title: 'Sample',
    slug: 'sample',
    type: 'scholarship',
    status: 'active',
    provider: 'Org',
    region: 'National',
    grant_amount: null,
    coverage: null,
    deadline: null,
    exam_date: null,
    external_url: 'https://example.org',
    ...overrides,
  } as Listing
}

describe('filterOpenListings', () => {
  const TODAY = '2026-12-01'

  it('excludes closed listings and scholarships with past deadlines', () => {
    const out = filterOpenListings([
      listing({ slug: 'expired-active', status: 'active', deadline: '2026-06-30' }),
      listing({ slug: 'closed-future', status: 'closed', deadline: '2027-06-30' }),
      listing({ slug: 'open-today', status: 'active', deadline: '2026-12-01' }),
      listing({ slug: 'open-future', status: 'upcoming', deadline: '2027-03-15' }),
      listing({ slug: 'tba', status: 'upcoming', deadline: null }),
    ], TODAY)

    expect(out.map(l => l.slug)).toEqual(['open-today', 'open-future', 'tba'])
  })

  it('uses exam_date for exams when deadline is null', () => {
    const out = filterOpenListings([
      listing({ slug: 'past-exam', type: 'exam', status: 'active', deadline: null, exam_date: '2026-08-10' }),
      listing({ slug: 'future-exam', type: 'exam', status: 'upcoming', deadline: null, exam_date: '2027-08-10' }),
    ], TODAY)

    expect(out.map(l => l.slug)).toEqual(['future-exam'])
  })
})
