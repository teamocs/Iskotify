import { pickNextStep, pickResumeMock, pickCountdown, pickCountdowns, planItemCopy, planItemMinutes, type PlanItemLike } from '../todayNextStep'

describe('planItemMinutes', () => {
  it('estimates a few minutes per item, and says nothing for a full mock', () => {
    expect(planItemMinutes({ kind: 'srs_review', targetCount: 15 })).toBe(8)
    expect(planItemMinutes({ kind: 'topic_practice', targetCount: 12 })).toBe(12)
    expect(planItemMinutes({ kind: 'diagnostic', targetCount: 1 })).toBe(10)
    expect(planItemMinutes({ kind: 'mock_section', targetCount: 1 })).toBeNull()
  })

  it('rides along on the next step', () => {
    const step = pickNextStep({
      items: [{ id: 1, kind: 'topic_practice', refId: 't', targetCount: 8, completedAt: null }],
      loading: false, error: false, tomorrowItemCount: 0, topicNameById: new Map(), resume: null,
    })
    expect(step).toMatchObject({ kind: 'task', minutes: 8 })
  })
})

describe('pickCountdowns', () => {
  const D = 86_400_000
  const now = Date.UTC(2026, 8, 26, 2)

  it('lists every upcoming focused exam, soonest first', () => {
    const list = pickCountdowns([
      { slug: 'acet', title: 'ACET', type: 'exam', examDate: now + 40 * D },
      { slug: 'upcat', title: 'UPCAT', type: 'exam', examDate: now + 12 * D },
      { slug: 'old', title: 'Old', type: 'exam', examDate: now - 3 * D },
      { slug: 'none', title: 'None', type: 'exam', examDate: null },
      { slug: 'dost', title: 'DOST', type: 'scholarship', examDate: now + 3 * D },
    ], now)
    expect(list.map(c => c.slug)).toEqual(['upcat', 'acet'])
    expect(list[0]!.days).toBe(12)
  })

  it('respects the limit', () => {
    const many = [1, 2, 3, 4, 5, 6].map(i => ({ slug: `e${i}`, title: `E${i}`, type: 'exam', examDate: now + i * D }))
    expect(pickCountdowns(many, now, undefined, 4)).toHaveLength(4)
  })
})

const DAY = 86_400_000
const topics = new Map([['t-alg', 'Algebra']])

function item(overrides: Partial<PlanItemLike> = {}): PlanItemLike {
  return { id: 1, kind: 'topic_practice', refId: 't-alg', targetCount: 10, completedAt: null, ...overrides }
}

describe('planItemCopy', () => {
  it('names the topic for topic practice and routes to it', () => {
    expect(planItemCopy(item(), topics)).toEqual({
      title: 'Practice Algebra',
      detail: '10 questions · your weakest area',
      route: '/practice/t-alg',
      actionLabel: 'Start practice',
      icon: 'drill',
    })
  })

  it('falls back to "this topic" when the topic name is unknown', () => {
    expect(planItemCopy(item({ refId: 'nope' }), topics).title).toBe('Practice this topic')
  })

  it('pluralises due flashcards and routes to the due queue', () => {
    expect(planItemCopy(item({ kind: 'srs_review', targetCount: 1 }), topics).title).toBe('Review 1 due flashcard')
    const many = planItemCopy(item({ kind: 'srs_review', targetCount: 12 }), topics)
    expect(many.title).toBe('Review 12 due flashcards')
    expect(many.route).toBe('/practice/due')
    expect(many.actionLabel).toBe('Review cards')
  })

  it('routes a mock section to its exam and the diagnostic to the diagnostic', () => {
    expect(planItemCopy(item({ kind: 'mock_section', refId: 'upcat' }), topics).route).toBe('/practice/exam/upcat')
    expect(planItemCopy(item({ kind: 'diagnostic', refId: '' }), topics).route).toBe('/practice/diagnostic')
  })

  it('names the mock item for what it opens: the full timed mock, not a section', () => {
    const c = planItemCopy(item({ kind: 'mock_section', refId: 'upcat' }), topics)
    expect(c).toMatchObject({ title: 'Timed mock', detail: 'A full, timed dress rehearsal for the real exam', actionLabel: 'Start mock' })
    expect(planItemCopy(item({ kind: 'diagnostic', refId: '' }), topics).route).toBe('/practice/diagnostic')
  })
})

describe('pickResumeMock', () => {
  const run = (o = {}) => ({ answered: 1, total: 4, expired: false, timed: true, sprint: false, updatedAt: 1, ...o })
  const names = new Map([['upcat', 'UPCAT'], ['acet', 'ACET']])

  it('picks the one touched last', () => {
    expect(pickResumeMock(new Map([['upcat', run({ updatedAt: 5 })], ['acet', run({ updatedAt: 9 })]]), names))
      .toEqual({ slug: 'acet', title: 'ACET', answered: 1, total: 4, timed: true, sprint: false })
  })

  it('leaves out a mock whose time ran out: it can only be handed in', () => {
    expect(pickResumeMock(new Map([['upcat', run({ expired: true })]]), names)).toBeNull()
  })
})

describe('pickNextStep', () => {
  const base = { items: [] as PlanItemLike[], loading: false, error: false, tomorrowItemCount: 0, topicNameById: topics, resume: null }

  it('is loading while the plan loads, even if stale items exist', () => {
    expect(pickNextStep({ ...base, loading: true, items: [item()] }).kind).toBe('loading')
  })

  it('reports an error only when there is nothing to show', () => {
    expect(pickNextStep({ ...base, error: true }).kind).toBe('error')
    // Stale-but-usable items beat an error: the student can still act.
    expect(pickNextStep({ ...base, error: true, items: [item()] }).kind).toBe('task')
  })

  it('picks the first item that is not done', () => {
    const step = pickNextStep({
      ...base,
      items: [
        item({ id: 1, completedAt: 123 }),
        item({ id: 2, kind: 'srs_review', targetCount: 5 }),
        item({ id: 3 }),
      ],
    })
    expect(step).toMatchObject({
      kind: 'task', title: 'Review 5 due flashcards', route: '/practice/due',
    })
  })

  describe('an unfinished mock', () => {
    const resume = { slug: 'upcat', title: 'UPCAT', answered: 12, total: 40, timed: true, sprint: false }

    it('comes before the plan, and even before it has loaded', () => {
      const step = pickNextStep({ ...base, loading: true, items: [item()], resume })
      expect(step).toEqual({
        kind: 'task', minutes: null, title: 'Finish your UPCAT mock',
        detail: '12 of 40 answered. The clock is still running.', route: '/practice/exam/upcat?resume=1', actionLabel: 'Resume mock', icon: 'mock',
      })
    })

    it('calls a Study Sprint what it is', () => {
      expect(pickNextStep({ ...base, resume: { ...resume, sprint: true } }))
        .toMatchObject({ title: 'Finish your UPCAT Study Sprint', actionLabel: 'Resume sprint' })
    })

    it('says nothing about a clock when it has none', () => {
      expect(pickNextStep({ ...base, resume: { ...resume, timed: false } }))
        .toMatchObject({ detail: '12 of 40 answered. Your answers are saved.' })
    })

    it('waits to know, so the plan never shows first and then changes', () => {
      expect(pickNextStep({ ...base, items: [item()], resume: undefined }).kind).toBe('loading')
    })
  })

  it('is "done" when every item is complete, carrying tomorrow\'s count', () => {
    const step = pickNextStep({ ...base, tomorrowItemCount: 4, items: [item({ completedAt: 1 })] })
    expect(step).toEqual({ kind: 'done', reason: 'complete', tomorrowCount: 4 })
  })

  it('is "done" with reason "empty" when nothing was planned today', () => {
    expect(pickNextStep(base)).toEqual({ kind: 'done', reason: 'empty', tomorrowCount: 0 })
  })
})

describe('pickCountdown on the local calendar (Asia/Manila, +8h)', () => {
  const PH = 8 * 3_600_000
  const exam = Date.UTC(2026, 9, 1) // 'YYYY-MM-DD' exam date, stored at UTC midnight
  const listing = [{ slug: 'upcat', title: 'UPCAT', type: 'exam', examDate: exam }]
  const at = (d: number, h: number, m = 0) => Date.UTC(2026, 8, d, h - 8, m) // local wall clock on Sep d (d=31 -> Oct 1)

  it('stays at 0 days all through exam day, including after 08:00 local', () => {
    for (const [h, m] of [[0, 0], [7, 59], [8, 1], [23, 59]] as const) {
      expect(pickCountdown(listing, at(31, h, m), PH)?.days).toBe(0)
    }
  })

  it('counts whole calendar days before the exam', () => {
    expect(pickCountdown(listing, at(30, 23, 59), PH)?.days).toBe(1)
    expect(pickCountdown(listing, at(30, 8, 1), PH)?.days).toBe(1)
    expect(pickCountdown(listing, at(30, 7, 59), PH)?.days).toBe(1)
    expect(pickCountdown(listing, at(29, 23, 59), PH)?.days).toBe(2)
  })

  it('drops the countdown the day after the exam', () => {
    expect(pickCountdown(listing, at(32, 0, 1), PH)).toBeNull()
  })
})

describe('pickCountdown', () => {
  const now = Date.UTC(2026, 8, 26, 2) // 26 Sep 2026, 10:00 PHT

  it('returns null when no focused exam has a future date', () => {
    expect(pickCountdown([], now)).toBeNull()
    expect(pickCountdown([{ slug: 'upcat', title: 'UPCAT', type: 'exam', examDate: now - DAY }], now)).toBeNull()
    expect(pickCountdown([{ slug: 'upcat', title: 'UPCAT', type: 'exam', examDate: null }], now)).toBeNull()
  })

  it('picks the soonest upcoming exam, ignoring schools and scholarships', () => {
    const c = pickCountdown([
      { slug: 'acet', title: 'ACET 2027', type: 'exam', examDate: now + 40 * DAY },
      { slug: 'upcat', title: 'UPCAT 2027', type: 'exam', examDate: now + 12 * DAY },
      { slug: 'school:x', title: 'Some School', type: 'school', examDate: now + 2 * DAY },
      { slug: 'dost', title: 'DOST', type: 'scholarship', examDate: now + 3 * DAY },
    ], now)
    expect(c).toEqual({ slug: 'upcat', title: 'UPCAT 2027', days: 12, dateMs: now + 12 * DAY })
  })

  it('counts calendar days: an exam later the same day is 0, the next calendar day is 1', () => {
    expect(pickCountdown([{ slug: 'u', title: 'U', type: 'exam', examDate: now + 3_600_000 }], now, 0)?.days).toBe(0)
    expect(pickCountdown([{ slug: 'u', title: 'U', type: 'exam', examDate: now + DAY }], now, 0)?.days).toBe(1)
    expect(pickCountdown([{ slug: 'u', title: 'U', type: 'exam', examDate: now }], now)?.days).toBe(0)
  })
})
