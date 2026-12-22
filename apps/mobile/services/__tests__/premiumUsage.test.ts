/**
 * P3 Full Access: the offline premium cache on user_settings, and the counts
 * the free limits are checked against. Real SQLite (CREATE_SQL + MIGRATIONS).
 */
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../db/schema'
import { CREATE_SQL, MIGRATIONS } from '../../db/client'
import type { DrizzleClient } from '../../db/client'
import { readPremiumCache, writePremiumCache, clearPremiumCache } from '../premiumCache'
import { countPracticeAnswersToday, countFullMocks, countPracticeHeld, hasHeldFullMock } from '../premiumUsage'
import { saveExamRun } from '../examRuns'

function makeDb() {
  const raw = new Database(':memory:')
  raw.exec(CREATE_SQL)
  for (const sql of MIGRATIONS) { try { raw.exec(sql) } catch { /* dup */ } }
  return { raw, db: drizzle(raw, { schema }) as unknown as DrizzleClient }
}

// 2026-10-02 10:00 in Manila.
const NOW = Date.UTC(2026, 9, 2, 2, 0)
const MANILA_MIDNIGHT = Date.UTC(2026, 9, 1, 16, 0)

function session(db: DrizzleClient, kind: string, attemptKey: number, listingSlug = 'upcat') {
  return db.insert(schema.practiceSessions).values({
    listingSlug, topicId: '', deckId: '', score: 1, total: 1, durationSecs: 60,
    completedAt: attemptKey + 60_000, subtest: 'Math', kind, attemptKey,
  })
}

function attempts(db: DrizzleClient, sessionKey: number, answeredAt: number, picks: (number | null)[], sourceTable = 'upcat_questions') {
  return db.insert(schema.questionAttempts).values(picks.map((selectedIndex, i) => ({
    sessionKey, sourceTable, questionId: `q${sessionKey}-${i}`, listingSlug: 'upcat', subtest: 'Math', topic: null,
    selectedIndex, correctIndex: 0, correct: selectedIndex === 0, elapsedMs: 1000, answeredAt,
  })))
}

describe('premium cache (user_settings.premium_cached / premium_checked_at)', () => {
  it('reads false before anything was stored', async () => {
    const { db } = makeDb()
    expect(await readPremiumCache(db)).toEqual({ premium: false, expiresAt: null, checkedAt: 0, userId: '' })
  })

  it('stores and reads back the last known state', async () => {
    const { db, raw } = makeDb()
    await writePremiumCache(db, true, 'u1', 1234, 5678)
    expect(await readPremiumCache(db)).toEqual({ premium: true, expiresAt: 5678, checkedAt: 1234, userId: 'u1' })
    const r = raw.prepare('SELECT premium_cached, premium_checked_at, premium_user_id, premium_expires_at FROM user_settings WHERE id = 1').get()
    expect(r).toEqual({ premium_cached: 1, premium_checked_at: 1234, premium_user_id: 'u1', premium_expires_at: 5678 })
  })

  it('clears to free on sign-out', async () => {
    const { db } = makeDb()
    await writePremiumCache(db, true, 'u1', 1234, 5678)
    await clearPremiumCache(db)
    expect(await readPremiumCache(db)).toEqual({ premium: false, expiresAt: null, checkedAt: 0, userId: '' })
  })

  it('never touches the rest of the settings row', async () => {
    const { db, raw } = makeDb()
    raw.prepare("INSERT INTO user_settings (id, full_name, age_band) VALUES (1, 'Juan', 'adult')").run()
    await writePremiumCache(db, true, 'u1', 99)
    const r = raw.prepare('SELECT full_name, age_band, push_dirty_at FROM user_settings WHERE id = 1').get()
    expect(r).toEqual({ full_name: 'Juan', age_band: 'adult', push_dirty_at: 0 })
  })
})

describe('countPracticeAnswersToday', () => {
  it('counts answered UPCAT drill questions from today, in Manila time', async () => {
    const { db } = makeDb()
    const k1 = MANILA_MIDNIGHT + 60_000
    await session(db, 'drill', k1)
    await attempts(db, k1, MANILA_MIDNIGHT + 120_000, [0, 1, 2, null]) // 3 answered, 1 skipped
    const k2 = NOW - 600_000
    await session(db, 'drill', k2)
    await attempts(db, k2, NOW - 1000, [0, 0])
    expect(await countPracticeAnswersToday(db, NOW)).toBe(5)
  })

  it('ignores yesterday (before Manila midnight)', async () => {
    const { db } = makeDb()
    const k = MANILA_MIDNIGHT - 120_000
    await session(db, 'drill', k)
    await attempts(db, k, MANILA_MIDNIGHT - 1, [0, 1, 2])
    expect(await countPracticeAnswersToday(db, NOW)).toBe(0)
  })

  it('leaves out the diagnostic, onboarding, mocks, Study Sprint and flashcards', async () => {
    const { db } = makeDb()
    let k = NOW - 3_600_000
    for (const kind of ['diagnostic', 'onboarding', 'mock', 'sprint']) {
      k += 1000
      await session(db, kind, k)
      await attempts(db, k, NOW - 1000, [0, 1])
    }
    k += 1000
    await session(db, 'flashcard', k)
    await attempts(db, k, NOW - 1000, [0, 1], 'flashcards')
    expect(await countPracticeAnswersToday(db, NOW)).toBe(0)
  })

  it('counts a drill whose rows span several subtests once per question', async () => {
    const { db } = makeDb()
    const k = NOW - 60_000
    await session(db, 'drill', k)
    await db.insert(schema.practiceSessions).values({
      listingSlug: 'upcat', topicId: '', deckId: '', score: 1, total: 1, durationSecs: 60,
      completedAt: k + 60_000, subtest: 'Science', kind: 'drill', attemptKey: k,
    })
    await attempts(db, k, NOW - 1000, [0, 1, 2])
    expect(await countPracticeAnswersToday(db, NOW)).toBe(3)
  })
})

describe('countFullMocks', () => {
  it('counts completed full-mock sittings for one exam (one sitting = many section rows)', async () => {
    const { db } = makeDb()
    await session(db, 'mock', 1000, 'upcat')
    await session(db, 'mock', 1000, 'upcat')
    await session(db, 'mock', 2000, 'upcat')
    await session(db, 'mock', 3000, 'nmat')
    await session(db, 'sprint', 4000, 'upcat')
    await session(db, 'drill', 5000, 'upcat')
    expect(await countFullMocks(db, 'upcat')).toBe(2)
    expect(await countFullMocks(db, 'nmat')).toBe(1)
    expect(await countFullMocks(db, 'pmma')).toBe(0)
  })
})

describe('saved runs hold part of the free limits', () => {
  const save = async (db: DrizzleClient, runKey: string, over: object = {}, updatedAt = NOW - 60_000) => {
    const [kind, slug, mode] = runKey.split(':')
    jest.spyOn(Date, 'now').mockReturnValue(updatedAt)
    await saveExamRun(db, {
      runKey, kind: kind!, slug: slug!, mode: mode ?? 'full', questionIds: ['a', 'b', 'c', 'd'], sectionNames: [], answers: { 0: 1 },
      idx: 0, sectionIdx: 0, floorIdx: 0, endTime: NOW + 60_000, sectionEndTime: null, startedAt: updatedAt, ...over,
    })
    jest.mocked(Date.now).mockRestore()
  }

  it('a live drill holds every question it was given, except the run being replaced', async () => {
    const { db } = makeDb()
    await save(db, 'upcat:Math:quick')
    await save(db, 'upcat:Science:full')
    await save(db, 'upcat:mistakes:quick')
    expect(await countPracticeHeld(db, 'none', NOW)).toBe(12)
    expect(await countPracticeHeld(db, 'upcat:Math:quick', NOW)).toBe(8)
  })

  it('an expired drill holds only its answers, and nothing from the next Manila day', async () => {
    const { db } = makeDb()
    await save(db, 'upcat:Math:quick', { endTime: NOW - 1 })
    expect(await countPracticeHeld(db, '', NOW)).toBe(1)
    await save(db, 'upcat:Math:quick', { endTime: MANILA_MIDNIGHT - 1 }, MANILA_MIDNIGHT - 60_000)
    expect(await countPracticeHeld(db, '', NOW)).toBe(0)
  })

  it('a drill showing answers as you go holds like an exam-style one: a minute a question, then its answers, never the next day', async () => {
    const { db } = makeDb()
    const noClock = { checked: [0], endTime: NOW + 86_000_000 }
    await save(db, 'upcat:Math:quick', noClock) // left 1 minute ago, 4 questions
    expect(await countPracticeHeld(db, '', NOW)).toBe(4)
    await save(db, 'upcat:Math:quick', noClock, NOW - 5 * 60_000)
    expect(await countPracticeHeld(db, '', NOW)).toBe(1)
    await save(db, 'upcat:Math:quick', noClock, MANILA_MIDNIGHT - 3_600_000)
    expect(await countPracticeHeld(db, '', NOW)).toBe(0)
  })

  it('full mocks, exams and the diagnostic hold no practice questions', async () => {
    const { db } = makeDb()
    for (const k of ['upcat:all:full', 'exam:upcat', 'diagnostic:upcat']) await save(db, k)
    expect(await countPracticeHeld(db, '', NOW)).toBe(0)
  })

  it('a full mock in progress counts for its exam, under either route', async () => {
    const { db } = makeDb()
    await save(db, 'exam:upcat')
    expect(await hasHeldFullMock(db, 'upcat', 'upcat:all:full', NOW)).toBe(true)
    expect(await hasHeldFullMock(db, 'upcat', 'exam:upcat', NOW)).toBe(false)
    expect(await hasHeldFullMock(db, 'ustet', '', NOW)).toBe(false)
  })

  it('the UPCAT runner full mock counts for upcat even after expiring overnight; sprints and drills never do', async () => {
    const { db } = makeDb()
    await save(db, 'upcat:all:full')
    expect(await hasHeldFullMock(db, 'upcat', 'exam:upcat', NOW)).toBe(true)
    expect(await hasHeldFullMock(db, 'all', '', NOW)).toBe(false)
    // An overnight expired full mock can still be submitted until discarded, so it keeps holding the slot.
    await save(db, 'upcat:all:full', { endTime: MANILA_MIDNIGHT - 1 }, MANILA_MIDNIGHT - 60_000)
    expect(await hasHeldFullMock(db, 'upcat', '', NOW)).toBe(true)
    // Clearing it leaves only sprints and drills, which never hold a full-mock slot.
    await db.delete(schema.examRuns)
    await save(db, 'exam:upcat', { mode: 'sprint' })
    await save(db, 'upcat:all:quick')
    expect(await hasHeldFullMock(db, 'upcat', '', NOW)).toBe(false)
  })
})
