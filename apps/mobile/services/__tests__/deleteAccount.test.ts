/**
 * services/deleteAccount.ts: the client half of "Delete account".
 * The server (POST /api/account/delete on the admin host) removes the login and
 * every row; this clears the phone afterwards. Order matters: nothing local may
 * go before the server says yes.
 */
import { deleteAccount, isDeleteConfirmed, DELETE_CONFIRM_WORD } from '../deleteAccount'
import { takeAccountNotice, ACCOUNT_DELETED_NOTICE } from '../accountNotice'

const calls: string[] = []
const mockGetSession = jest.fn()
const mockSignOut = jest.fn()
const mockResetAll = jest.fn()
const mockCancelPush = jest.fn()
const mockWipeWebStorage = jest.fn()
const mockFetch = jest.fn()
let mockPlatformOS: 'ios' | 'android' | 'web' = 'android'

const mockCancelEveryReminder = jest.fn().mockResolvedValue(undefined)
jest.mock('../notifications', () => ({ cancelEveryReminder: () => mockCancelEveryReminder() }))
jest.mock('react-native', () => ({
  Platform: {
    get OS() { return mockPlatformOS },
  },
}))
jest.mock('../supabase', () => ({
  supabase: {
    auth: {
      getSession: (...a: unknown[]) => mockGetSession(...a),
      signOut: (...a: unknown[]) => mockSignOut(...a),
    },
  },
}))
jest.mock('../resetStudyData', () => ({
  resetAllAccountData: (...a: unknown[]) => mockResetAll(...a),
}))
jest.mock('../pushScheduler', () => ({
  cancelPendingPush: (...a: unknown[]) => mockCancelPush(...a),
}))
jest.mock('../webReset', () => ({
  wipeWebStorage: (...a: unknown[]) => mockWipeWebStorage(...a),
}))
const mockPush = jest.fn()
jest.mock('../sync', () => ({
  pushBeforeSignOut: (...a: unknown[]) => mockPush(...a),
  pushUserData: (...a: unknown[]) => mockPush(...a),
}))

const mockResetAnalytics = jest.fn()
jest.mock('../../lib/analytics', () => ({ resetAnalytics: () => mockResetAnalytics() }))

const mockSignOutPremium = jest.fn()
jest.mock('../premiumState', () => ({ signOutPremium: (...a: unknown[]) => mockSignOutPremium(...a) }))

const db = { tag: 'db' } as never
const okResponse = (status = 200, body: unknown = { ok: true }) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response

beforeEach(() => {
  calls.length = 0
  mockPlatformOS = 'android'
  jest.clearAllMocks()
  takeAccountNotice() // drain
  ;(global as { fetch: unknown }).fetch = mockFetch
  mockGetSession.mockResolvedValue({ data: { session: { access_token: 'tok-123' } } })
  mockCancelPush.mockImplementation(() => { calls.push('cancelPush') })
  mockFetch.mockImplementation(async () => { calls.push('request'); return okResponse() })
  mockResetAll.mockImplementation(async () => { calls.push('reset') })
  mockSignOut.mockImplementation(async () => { calls.push('signOut'); return { error: null } })
  mockWipeWebStorage.mockImplementation(async () => { calls.push('wipeWeb') })
})

describe('isDeleteConfirmed', () => {
  it('needs the word DELETE, typed exactly (spaces around it are fine)', () => {
    expect(DELETE_CONFIRM_WORD).toBe('DELETE')
    expect(isDeleteConfirmed('DELETE')).toBe(true)
    expect(isDeleteConfirmed('  DELETE ')).toBe(true)
    expect(isDeleteConfirmed('delete')).toBe(false)
    expect(isDeleteConfirmed('DELET')).toBe(false)
    expect(isDeleteConfirmed('DELETE ME')).toBe(false)
    expect(isDeleteConfirmed('')).toBe(false)
  })
})

describe('deleteAccount', () => {
  it('cancels pending pushes, POSTs to /api/account/delete with the session token, then wipes all local data, then signs out', async () => {
    const res = await deleteAccount(db)
    expect(res).toEqual({ ok: true })
    expect(mockFetch).toHaveBeenCalledTimes(1)
    const [url, init] = mockFetch.mock.calls[0]
    expect(url).toMatch(/\/api\/account\/delete$/)
    expect(init.method).toBe('POST')
    expect(init.headers.Authorization).toBe('Bearer tok-123')
    expect(mockResetAll).toHaveBeenCalledWith(db)
    expect(mockWipeWebStorage).not.toHaveBeenCalled()
    expect(calls).toEqual(['cancelPush', 'request', 'reset', 'signOut'])
  })

  it('on web, also wipes IndexedDB and Supabase localStorage after the server confirms deletion', async () => {
    mockPlatformOS = 'web'
    const res = await deleteAccount(db)
    expect(res).toEqual({ ok: true })
    expect(calls).toEqual(['cancelPush', 'request', 'reset', 'signOut', 'wipeWeb'])
  })

  it('on web, never wipes IndexedDB when the server deletion fails', async () => {
    mockPlatformOS = 'web'
    mockFetch.mockResolvedValue(okResponse(500, {}))
    const res = await deleteAccount(db)
    expect(res.ok).toBe(false)
    expect(mockWipeWebStorage).not.toHaveBeenCalled()
  })

  it('sends no user id in the body (the server takes it from the verified token)', async () => {
    await deleteAccount(db)
    expect(mockFetch.mock.calls[0][1].body).toBeUndefined()
  })

  it('signs out locally only (the server session is already gone)', async () => {
    await deleteAccount(db)
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('never pushes a backup first (it would re-create what is being deleted)', async () => {
    await deleteAccount(db)
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('silences every reminder on the device once the account is gone', async () => {
    mockCancelEveryReminder.mockClear()
    await deleteAccount(db)
    expect(mockCancelEveryReminder).toHaveBeenCalledTimes(1)
  })

  it('switches analytics off once the account is gone', async () => {
    await deleteAccount(db)
    expect(mockResetAnalytics).toHaveBeenCalled()
  })

  it('forgets Full Access on this device (RevenueCat logout + cache) once the account is gone', async () => {
    await deleteAccount(db)
    expect(mockSignOutPremium).toHaveBeenCalledWith(db)
  })

  it('keeps Full Access state as it was when the deletion fails', async () => {
    mockFetch.mockImplementation(async () => okResponse(500, {}))
    await deleteAccount(db)
    expect(mockSignOutPremium).not.toHaveBeenCalled()
  })

  it('keeps analytics as it was when the deletion fails', async () => {
    mockFetch.mockImplementation(async () => okResponse(500, {}))
    await deleteAccount(db)
    expect(mockResetAnalytics).not.toHaveBeenCalled()
  })

  it('leaves a notice for the landing screen on success', async () => {
    await deleteAccount(db)
    expect(takeAccountNotice()).toBe(ACCOUNT_DELETED_NOTICE)
    expect(takeAccountNotice()).toBeNull() // shown once
  })

  it('with no session, asks to sign in again and sends nothing', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } })
    const res = await deleteAccount(db)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/sign in again/i)
    expect(mockFetch).not.toHaveBeenCalled()
    expect(mockResetAll).not.toHaveBeenCalled()
  })

  it('on 401 asks to sign in again and keeps ALL local data', async () => {
    mockFetch.mockResolvedValue(okResponse(401, { ok: false, error: 'Not signed in' }))
    const res = await deleteAccount(db)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/sign in again/i)
    expect(mockResetAll).not.toHaveBeenCalled()
    expect(mockSignOut).not.toHaveBeenCalled()
    expect(takeAccountNotice()).toBeNull()
  })

  it('on a server error shows the server message and keeps ALL local data, staying signed in', async () => {
    mockFetch.mockResolvedValue(okResponse(500, { ok: false, error: 'We couldn’t delete your account. Nothing was deleted, so you can try again.' }))
    const res = await deleteAccount(db)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/Nothing was deleted/)
    expect(mockResetAll).not.toHaveBeenCalled()
    expect(mockSignOut).not.toHaveBeenCalled()
    expect(takeAccountNotice()).toBeNull()
  })

  it('on a 500 without a readable body falls back to a generic message', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 502, json: async () => { throw new Error('not json') } } as unknown as Response)
    const res = await deleteAccount(db)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/couldn.t delete your account/i)
    expect(mockResetAll).not.toHaveBeenCalled()
  })

  it('on a network failure keeps ALL local data too', async () => {
    mockFetch.mockRejectedValue(new Error('Network request failed'))
    const res = await deleteAccount(db)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/connection/i)
    expect(mockResetAll).not.toHaveBeenCalled()
    expect(mockSignOut).not.toHaveBeenCalled()
  })

  it('once the server has deleted the account, a local reset failure still ends signed out and counts as success', async () => {
    mockResetAll.mockRejectedValue(new Error('disk full'))
    const res = await deleteAccount(db)
    expect(res).toEqual({ ok: true })
    expect(mockSignOut).toHaveBeenCalled()
  })

  it('a sign-out failure after deletion is not an error either', async () => {
    mockSignOut.mockRejectedValue(new Error('offline'))
    const res = await deleteAccount(db)
    expect(res).toEqual({ ok: true })
  })
})
