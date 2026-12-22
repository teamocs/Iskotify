/**
 * P3 Full Access: the app-wide premium state. Combines the store (mocked
 * premium adapter), the server entitlement row (mocked) and the offline cache
 * (real SQLite), behind EXPO_PUBLIC_PAYWALL_ENABLED.
 */
import { AuthRetryableFetchError } from '@supabase/supabase-js'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../db/schema'
import { CREATE_SQL, MIGRATIONS } from '../../db/client'
import type { DrizzleClient } from '../../db/client'
import {
  initPremium, refreshPremium, signOutPremium, pollPremium, confirmPurchase, getPremiumSnapshot, subscribePremium, whenPremiumReady,
  buyFullAccess, restoreFullAccessForUser, forgetPremiumState, _resetPremiumForTests,
} from '../premiumState'
import { readPremiumCache, writePremiumCache } from '../premiumCache'
import { supabase } from '../supabase'

const mockAuth: { userId: string | null; listener: ((event: string, session: unknown) => void) | null } = { userId: 'u1', listener: null }
jest.mock('../supabase', () => ({
  AUTH_STORAGE_KEY: 'k',
  authStorage: { getItem: () => JSON.stringify({ refresh_token: 'r', user: { id: 'u1' } }) },
  supabase: {
    auth: {
      getSession: jest.fn(async () => ({ data: { session: mockAuth.userId ? { user: { id: mockAuth.userId } } : null } })),
      onAuthStateChange: jest.fn((cb: (event: string, session: unknown) => void) => {
        mockAuth.listener = cb
        return { data: { subscription: { unsubscribe: jest.fn() } } }
      }),
    },
  },
}))

const mockStore = {
  configureStore: jest.fn(),
  storeLogIn: jest.fn(async (_id: string) => true),
  storeLogOut: jest.fn(async () => undefined),
  storeHasPremium: jest.fn(async (): Promise<boolean | null> => null),
  purchaseFullAccess: jest.fn(async (_id: string, _plan: string) => ({ status: 'success' })),
  restoreFullAccess: jest.fn(async (_id: string) => ({ status: 'success' })),
}
jest.mock('../premium', () => ({
  configureStore: () => mockStore.configureStore(),
  storeLogIn: (id: string) => mockStore.storeLogIn(id),
  storeLogOut: () => mockStore.storeLogOut(),
  storeHasPremium: () => mockStore.storeHasPremium(),
  purchaseFullAccess: (id: string, plan: string) => mockStore.purchaseFullAccess(id, plan),
  restoreFullAccess: (id: string) => mockStore.restoreFullAccess(id),
}))

// What the server says: true / false = access with no end date / none, null = could not be read,
// or a row with its end date and the server's time.
type Row = { premium: boolean; expiresAt: number | null; now: number }
const mockRow = jest.fn(async (_id: string): Promise<boolean | Row | null> => null)
jest.mock('../entitlements', () => ({
  fetchEntitlement: async (id: string) => {
    const r = await mockRow(id)
    return typeof r === 'boolean' ? { premium: r, expiresAt: null, now: Date.now() } : r
  },
}))

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  AppState: { addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
}))

function makeDb() {
  const raw = new Database(':memory:')
  raw.exec(CREATE_SQL)
  for (const sql of MIGRATIONS) { try { raw.exec(sql) } catch { /* dup */ } }
  return drizzle(raw, { schema }) as unknown as DrizzleClient
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_PAYWALL_ENABLED = '1'
  mockAuth.userId = 'u1'
  mockAuth.listener = null
  jest.clearAllMocks()
  mockStore.storeHasPremium.mockResolvedValue(null)
  mockRow.mockResolvedValue(null)
  _resetPremiumForTests()
})
afterAll(() => { delete process.env.EXPO_PUBLIC_PAYWALL_ENABLED })

it('with the flag off, reports unlimited access and never touches the store', async () => {
  delete process.env.EXPO_PUBLIC_PAYWALL_ENABLED
  _resetPremiumForTests()
  const db = makeDb()
  await initPremium(db)
  expect(getPremiumSnapshot()).toEqual({ enabled: false, isPremium: false, unlimited: true, loading: false, expiresAt: null })
  expect(mockStore.configureStore).not.toHaveBeenCalled()
  expect(mockRow).not.toHaveBeenCalled()
})

it('offline, a paying student keeps access from the cache', async () => {
  const db = makeDb()
  await writePremiumCache(db, true, 'u1', 5)
  await initPremium(db)
  expect(getPremiumSnapshot()).toMatchObject({ enabled: true, isPremium: true, unlimited: true, loading: false })
})

it('starts loading, then settles on what the server says, and caches it', async () => {
  const db = makeDb()
  const seen: boolean[] = []
  const unsub = subscribePremium(() => seen.push(getPremiumSnapshot().loading))
  expect(getPremiumSnapshot().loading).toBe(true)
  mockRow.mockResolvedValue(true)
  await initPremium(db)
  unsub()
  expect(getPremiumSnapshot()).toMatchObject({ isPremium: true, loading: false })
  expect(mockStore.storeLogIn).toHaveBeenCalledWith('u1')
  expect(mockRow).toHaveBeenCalledWith('u1')
  expect((await readPremiumCache(db)).premium).toBe(true)
  expect(seen).toContain(false)
})

it('only the server entitlement row grants access, never the store (RevenueCat ids are client-asserted)', async () => {
  const db = makeDb()
  mockStore.storeHasPremium.mockResolvedValue(true)
  mockRow.mockResolvedValue(false)
  await initPremium(db)
  expect(getPremiumSnapshot().isPremium).toBe(false)
  expect(mockStore.storeHasPremium).not.toHaveBeenCalled()
})

it('logs RevenueCat in with the signed-in Supabase user id', async () => {
  const db = makeDb()
  mockAuth.userId = 'supabase-uid-7'
  await initPremium(db)
  expect(mockStore.storeLogIn).toHaveBeenCalledWith('supabase-uid-7')
})

it('a refund (both sources say no) takes access away', async () => {
  const db = makeDb()
  await writePremiumCache(db, true, 'u1', 5)
  mockRow.mockResolvedValue(false)
  await initPremium(db)
  expect(getPremiumSnapshot()).toMatchObject({ isPremium: false, unlimited: false })
  expect((await readPremiumCache(db)).premium).toBe(false)
})

it('signed out is free, and the cache is cleared', async () => {
  const db = makeDb()
  await writePremiumCache(db, true, 'u1', 5)
  mockAuth.userId = null
  await initPremium(db)
  expect(getPremiumSnapshot().isPremium).toBe(false)
  expect((await readPremiumCache(db)).premium).toBe(false)
})

it('sign-out logs RevenueCat out and forgets Full Access on this device', async () => {
  const db = makeDb()
  mockRow.mockResolvedValue(true)
  await initPremium(db)
  expect(getPremiumSnapshot().isPremium).toBe(true)
  await signOutPremium(db)
  expect(mockStore.storeLogOut).toHaveBeenCalled()
  expect(getPremiumSnapshot().isPremium).toBe(false)
  expect((await readPremiumCache(db)).premium).toBe(false)
})

it('follows auth changes: a sign-out event clears access', async () => {
  jest.useFakeTimers()
  try {
    const db = makeDb()
    mockRow.mockResolvedValue(true)
    await initPremium(db)
    expect(mockAuth.listener).toBeTruthy()
    mockAuth.listener!('SIGNED_OUT', null)
    await jest.runAllTimersAsync()
    expect(mockStore.storeLogOut).toHaveBeenCalled()
    expect(getPremiumSnapshot().isPremium).toBe(false)
  } finally {
    jest.useRealTimers()
  }
})

it('after a web payment, polls the entitlement row until the webhook lands', async () => {
  const db = makeDb()
  await initPremium(db)
  mockRow.mockResolvedValueOnce(false).mockResolvedValueOnce(false).mockResolvedValue(true)
  expect(await pollPremium({ attempts: 5, intervalMs: 0 })).toBe(true)
  expect(getPremiumSnapshot().isPremium).toBe(true)
})

it('stops polling after the given attempts', async () => {
  const db = makeDb()
  await initPremium(db)
  mockRow.mockResolvedValue(false)
  mockRow.mockClear()
  expect(await pollPremium({ attempts: 3, intervalMs: 0 })).toBe(false)
  expect(mockRow).toHaveBeenCalledTimes(3)
})

it('stops polling once its signal is aborted (the screen closed)', async () => {
  const db = makeDb()
  await initPremium(db)
  const ctrl = new AbortController()
  mockRow.mockClear()
  mockRow.mockImplementation(async () => { ctrl.abort(); return false })
  expect(await pollPremium({ attempts: 5, intervalMs: 0, signal: ctrl.signal })).toBe(false)
  expect(mockRow).toHaveBeenCalledTimes(1)
  mockRow.mockClear()
  expect(await confirmPurchase({ attempts: 5, intervalMs: 0, signal: ctrl.signal })).toBe('pending')
  expect(mockRow).not.toHaveBeenCalled()
})

describe('confirmPurchase (after a Play purchase or restore)', () => {
  it('waits for the entitlement row, then reports confirmed', async () => {
    const db = makeDb()
    await initPremium(db)
    mockRow.mockResolvedValueOnce(false).mockResolvedValue(true)
    expect(await confirmPurchase({ attempts: 5, intervalMs: 0 })).toBe('confirmed')
    expect(getPremiumSnapshot().isPremium).toBe(true)
  })

  it('reports pending (never grants access) when the row has not arrived in time', async () => {
    const db = makeDb()
    await initPremium(db)
    mockRow.mockResolvedValue(false)
    expect(await confirmPurchase({ attempts: 3, intervalMs: 0 })).toBe('pending')
    expect(getPremiumSnapshot().isPremium).toBe(false)
    expect((await readPremiumCache(db)).premium).toBe(false)
  })
})

it('refreshPremium before init is a harmless no-op', async () => {
  expect(await refreshPremium()).toBe(false)
})

describe('buy / restore', () => {
  it('buys and restores as the signed-in Supabase user only', async () => {
    mockAuth.userId = 'supabase-uid-9'
    expect(await buyFullAccess('4m')).toEqual({ status: 'success' })
    expect(mockStore.purchaseFullAccess).toHaveBeenCalledWith('supabase-uid-9', '4m')
    expect(await restoreFullAccessForUser()).toEqual({ status: 'success' })
    expect(mockStore.restoreFullAccess).toHaveBeenCalledWith('supabase-uid-9')
  })

  it('asks for sign-in first', async () => {
    mockAuth.userId = null
    expect(await buyFullAccess('4m')).toEqual({ status: 'signed_out' })
    expect(await restoreFullAccessForUser()).toEqual({ status: 'signed_out' })
    expect(mockStore.purchaseFullAccess).not.toHaveBeenCalled()
  })
})

it('an account switch drops the previous access at once (no store logout racing the new login)', async () => {
  const db = makeDb()
  mockRow.mockResolvedValue(true)
  await initPremium(db)
  expect(getPremiumSnapshot().isPremium).toBe(true)
  mockRow.mockResolvedValue(false)
  forgetPremiumState()
  expect(getPremiumSnapshot().isPremium).toBe(false)
  expect(mockStore.storeLogOut).not.toHaveBeenCalled()
})

describe('no internet, and the login token has run out', () => {
  const unreachable = async () => ({ data: { session: null }, error: new AuthRetryableFetchError('Failed to fetch', 0) })

  it('a paying student keeps the access saved on this device, and it stays saved', async () => {
    const db = makeDb()
    await writePremiumCache(db, true, 'u1', 5)
    ;(supabase.auth.getSession as jest.Mock).mockImplementationOnce(unreachable)
    mockRow.mockClear()
    await initPremium(db)
    expect(getPremiumSnapshot()).toMatchObject({ isPremium: true, loading: false })
    expect(mockRow).not.toHaveBeenCalled()
    expect(await readPremiumCache(db)).toMatchObject({ premium: true, userId: 'u1' })
  })

  it('never checked on this device: unknown, not free', async () => {
    const db = makeDb()
    ;(supabase.auth.getSession as jest.Mock).mockImplementationOnce(unreachable)
    await initPremium(db)
    expect(getPremiumSnapshot()).toMatchObject({ isPremium: false, loading: true })
  })
})

describe('session unknown (getSession throws)', () => {
  const failSession = () => (supabase.auth.getSession as jest.Mock).mockRejectedValueOnce(new Error('storage unavailable'))

  it('a cached-premium student is not dropped to free on first load: it stays loading, then a later refresh settles it', async () => {
    const db = makeDb()
    await writePremiumCache(db, true, 'u1', 5)
    failSession()
    await initPremium(db)
    expect(getPremiumSnapshot()).toMatchObject({ isPremium: false, loading: true, unlimited: false })
    mockRow.mockResolvedValue(true)
    await refreshPremium()
    expect(getPremiumSnapshot()).toMatchObject({ isPremium: true, loading: false })
  })

  it('never grants from the cache when the account is unknown', async () => {
    const db = makeDb()
    await writePremiumCache(db, true, 'u1', 5)
    failSession()
    await initPremium(db)
    expect(getPremiumSnapshot().isPremium).toBe(false)
    expect(mockRow).not.toHaveBeenCalled()
  })

  it('signed out is still free (not left loading) and the cache is cleared', async () => {
    const db = makeDb()
    await writePremiumCache(db, true, 'u1', 5)
    mockAuth.userId = null
    await initPremium(db)
    expect(getPremiumSnapshot()).toMatchObject({ isPremium: false, loading: false })
    expect((await readPremiumCache(db)).premium).toBe(false)
  })

  it('keeps a known premium state when a later check cannot read the session', async () => {
    const db = makeDb()
    mockRow.mockResolvedValue(true)
    await initPremium(db)
    failSession()
    await refreshPremium()
    expect(getPremiumSnapshot()).toMatchObject({ isPremium: true, loading: false })
  })
})

describe('account switch (the cache belongs to one account)', () => {
  it("another account never inherits the previous account's cached access, even offline", async () => {
    const db = makeDb()
    await writePremiumCache(db, true, 'u1', 5)
    mockAuth.userId = 'u2'
    mockRow.mockResolvedValue(null) // offline: the row cannot be read
    const seen: boolean[] = []
    const unsub = subscribePremium(() => seen.push(getPremiumSnapshot().isPremium))
    await initPremium(db)
    unsub()
    expect(getPremiumSnapshot().isPremium).toBe(false)
    expect(seen).not.toContain(true)
  })

  it('stores which account the cached access belongs to', async () => {
    const db = makeDb()
    mockRow.mockResolvedValue(true)
    await initPremium(db)
    expect(await readPremiumCache(db)).toMatchObject({ premium: true, userId: 'u1' })
  })

  it("drops a refresh still in flight for the previous account (its answer never lands)", async () => {
    const db = makeDb()
    await initPremium(db)
    let resolveOld!: (v: boolean | Row | null) => void
    mockRow.mockImplementationOnce(() => new Promise(r => { resolveOld = r }))
    const old = refreshPremium()
    await new Promise(r => setTimeout(r, 0))
    // The account switches while u1's check is still running.
    mockAuth.userId = 'u2'
    mockRow.mockResolvedValue(false)
    forgetPremiumState()
    resolveOld(true)
    await old
    await new Promise(r => setTimeout(r, 0))
    await refreshPremium()
    expect(getPremiumSnapshot().isPremium).toBe(false)
    expect((await readPremiumCache(db)).premium).toBe(false)
  })

  it('after sign-out, a refresh still in flight cannot bring access back', async () => {
    const db = makeDb()
    await initPremium(db)
    let resolveOld!: (v: boolean | Row | null) => void
    mockRow.mockImplementationOnce(() => new Promise(r => { resolveOld = r }))
    const old = refreshPremium()
    await new Promise(r => setTimeout(r, 0))
    await signOutPremium(db)
    resolveOld(true)
    await old
    expect(getPremiumSnapshot().isPremium).toBe(false)
    expect((await readPremiumCache(db)).premium).toBe(false)
  })
})

describe('whenPremiumReady', () => {
  it('a student with no cached access stays loading until the server row is in', async () => {
    let answer!: (v: boolean) => void
    mockRow.mockImplementationOnce(() => new Promise(r => { answer = r }))
    const init = initPremium(makeDb())
    const ready = jest.fn()
    void whenPremiumReady().then(ready)
    await new Promise(r => setTimeout(r, 20))
    expect(getPremiumSnapshot().loading).toBe(true)
    expect(ready).not.toHaveBeenCalled()
    answer(true)
    await init
    expect(ready).toHaveBeenCalled()
    expect(getPremiumSnapshot()).toMatchObject({ isPremium: true, loading: false })
  })

  it('gives up after the timeout', async () => {
    expect(getPremiumSnapshot().loading).toBe(true)
    await whenPremiumReady(10)
    expect(getPremiumSnapshot().loading).toBe(true)
  })
})

describe('access with an end date', () => {
  const DAY = 86_400_000
  const T0 = Date.parse('2027-01-10T04:00:00Z')
  const until = (expiresAt: number, now = Date.now()): Row => ({ premium: expiresAt > now, expiresAt, now })
  const at = (ms: number) => jest.setSystemTime(ms)

  beforeEach(() => { jest.useFakeTimers({ now: T0 }) })
  afterEach(() => { _resetPremiumForTests(); jest.useRealTimers() })

  it('shows the end date and remembers it on this device', async () => {
    const db = makeDb()
    mockRow.mockResolvedValue(until(T0 + DAY))
    await initPremium(db)
    expect(getPremiumSnapshot()).toMatchObject({ isPremium: true, unlimited: true, expiresAt: T0 + DAY })
    expect(await readPremiumCache(db)).toEqual({ premium: true, userId: 'u1', expiresAt: T0 + DAY, checkedAt: T0 })
  })

  it('offline: keeps access until the end date, then stops', async () => {
    const db = makeDb()
    await writePremiumCache(db, true, 'u1', T0 - DAY, T0 + DAY)
    await initPremium(db)
    expect(getPremiumSnapshot()).toMatchObject({ isPremium: true, expiresAt: T0 + DAY })
    at(T0 + DAY)
    await refreshPremium()
    expect(getPremiumSnapshot()).toMatchObject({ isPremium: false, unlimited: false, expiresAt: T0 + DAY })
  })

  it('offline: a first launch after the end date never shows access', async () => {
    const db = makeDb()
    await writePremiumCache(db, true, 'u1', T0 - 2 * DAY, T0 - DAY)
    const seen: boolean[] = []
    const unsub = subscribePremium(() => seen.push(getPremiumSnapshot().isPremium))
    await initPremium(db)
    unsub()
    expect(seen).not.toContain(true)
    expect(getPremiumSnapshot()).toMatchObject({ isPremium: false, loading: false, expiresAt: T0 - DAY })
  })

  it('offline: setting the clock back after the end date does not bring access back', async () => {
    const db = makeDb()
    await writePremiumCache(db, true, 'u1', T0, T0 + DAY)
    at(T0 + 2 * DAY)
    await initPremium(db)
    expect(getPremiumSnapshot().isPremium).toBe(false)
    at(T0)
    await refreshPremium()
    expect(getPremiumSnapshot().isPremium).toBe(false)
  })

  it('offline: a clock set to before the last server answer counts as that moment', async () => {
    const db = makeDb()
    await writePremiumCache(db, true, 'u1', T0 + DAY, T0 + DAY) // checked at the very end, by the server's clock
    await initPremium(db)
    expect(getPremiumSnapshot().isPremium).toBe(false)
  })

  it('back online, the server answer replaces a wrong device clock', async () => {
    const db = makeDb()
    await writePremiumCache(db, true, 'u1', T0, T0 + DAY)
    at(T0 + 400 * DAY) // the device clock jumped ahead while offline
    await initPremium(db)
    expect(getPremiumSnapshot().isPremium).toBe(false)
    mockRow.mockResolvedValue(until(T0 + DAY, T0))
    await refreshPremium()
    expect(getPremiumSnapshot().isPremium).toBe(true)
    expect((await readPremiumCache(db)).checkedAt).toBe(T0)
  })

  it('stops at the end date while the app stays open', async () => {
    const db = makeDb()
    mockRow.mockResolvedValueOnce(until(T0 + 40 * DAY)) // longer than one timer can hold
    await initPremium(db)
    await jest.advanceTimersByTimeAsync(39 * DAY)
    expect(getPremiumSnapshot().isPremium).toBe(true)
    await jest.advanceTimersByTimeAsync(DAY + 2_000)
    expect(getPremiumSnapshot().isPremium).toBe(false)
  })

  it('stops at the end date even when the session cannot be read', async () => {
    const db = makeDb()
    mockRow.mockResolvedValueOnce(until(T0 + DAY))
    await initPremium(db)
    at(T0 + DAY)
    ;(supabase.auth.getSession as jest.Mock).mockRejectedValueOnce(new Error('storage unavailable'))
    await refreshPremium()
    expect(getPremiumSnapshot().isPremium).toBe(false)
  })

  it('adding time: waits for a later end date, not just for access', async () => {
    const db = makeDb()
    mockRow.mockResolvedValue(until(T0 + DAY))
    await initPremium(db)
    expect(await pollPremium({ attempts: 2, intervalMs: 0, beyond: T0 + DAY })).toBe(false)
    mockRow.mockResolvedValueOnce(until(T0 + DAY)).mockResolvedValue(until(T0 + 120 * DAY))
    expect(await confirmPurchase({ attempts: 3, intervalMs: 0, beyond: T0 + DAY })).toBe('confirmed')
    expect(getPremiumSnapshot().expiresAt).toBe(T0 + 120 * DAY)
    mockRow.mockResolvedValue(true) // no end date is later than any date
    expect(await pollPremium({ attempts: 1, intervalMs: 0, beyond: T0 + 120 * DAY })).toBe(true)
  })

  it('sign-out forgets the end date', async () => {
    const db = makeDb()
    mockRow.mockResolvedValue(until(T0 + DAY))
    await initPremium(db)
    await signOutPremium(db)
    expect(getPremiumSnapshot().expiresAt).toBeNull()
    expect((await readPremiumCache(db)).expiresAt).toBeNull()
  })
})
