import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { getDeviceUser, signOutDevice, whenBackOnline } from '../deviceSession'

const mockGetSession = jest.fn()
const mockGetItem = jest.fn()
const mockSignOut = jest.fn()
jest.mock('../supabase', () => ({
  AUTH_STORAGE_KEY: 'sb-test-auth-token',
  authStorage: { getItem: (key: string) => mockGetItem(key) },
  supabase: { auth: { getSession: () => mockGetSession(), signOut: (o?: unknown) => mockSignOut(o) } },
}))

const SAVED = JSON.stringify({ access_token: 'old', refresh_token: 'r', expires_at: 1, user: { id: 'u1', email: 'a@b.c' } })
const unreachable = { data: { session: null }, error: new AuthRetryableFetchError('Failed to fetch', 0) }
const live = { data: { session: { user: { id: 'u1', email: 'a@b.c' } } }, error: null }

let onLine: boolean | undefined
const listeners = new Map<string, () => void>()
const realNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
const realWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')

beforeEach(() => {
  onLine = true
  listeners.clear()
  mockGetSession.mockReset().mockResolvedValue(live)
  mockGetItem.mockReset().mockReturnValue(SAVED)
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { get onLine() { return onLine } } })
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      addEventListener: (name: string, fn: () => void) => listeners.set(name, fn),
      removeEventListener: (name: string) => listeners.delete(name),
    },
  })
})
afterAll(() => {
  if (realNavigator) Object.defineProperty(globalThis, 'navigator', realNavigator)
  if (realWindow) Object.defineProperty(globalThis, 'window', realWindow)
  else delete (globalThis as { window?: unknown }).window
})

describe('getDeviceUser', () => {
  it('online: the live session', async () => {
    expect(await getDeviceUser()).toEqual({ id: 'u1', email: 'a@b.c', live: true })
  })

  it('no connection: the saved session at once, without waiting on the auth client', async () => {
    onLine = false
    expect(await getDeviceUser()).toEqual({ id: 'u1', email: 'a@b.c', live: false })
    expect(mockGetSession).not.toHaveBeenCalled()
  })

  it('the server cannot be reached to renew the token: still signed in on this device', async () => {
    mockGetSession.mockResolvedValue(unreachable)
    expect(await getDeviceUser()).toMatchObject({ id: 'u1', live: false })
  })

  it('the server rejected the session: signed out, whatever is saved', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null }, error: new AuthApiError('Invalid Refresh Token', 400, 'refresh_token_not_found') })
    expect(await getDeviceUser()).toBeNull()
  })

  it('connected but without internet: opens on the saved session after 5 seconds, and asks less patiently after that', async () => {
    jest.useFakeTimers()
    try {
      mockGetSession.mockReturnValue(new Promise(() => undefined))
      const first = getDeviceUser()
      await jest.advanceTimersByTimeAsync(5000)
      expect(await first).toMatchObject({ id: 'u1', live: false })
      const second = getDeviceUser()
      await jest.advanceTimersByTimeAsync(300)
      expect(await second).toMatchObject({ live: false })
    } finally {
      jest.useRealTimers()
    }
    mockGetSession.mockResolvedValue(live)
    expect(await getDeviceUser()).toMatchObject({ live: true })
  })

  it('nobody saved here: waits for the auth client, which may be finishing a sign-in', async () => {
    mockGetItem.mockReturnValue(null)
    expect(await getDeviceUser()).toMatchObject({ id: 'u1', live: true })
  })

  it.each([['nothing saved', null], ['unreadable', '{oops'], ['no refresh token', '{"user":{"id":"u1"}}'], ['no user', '{"refresh_token":"r"}']])(
    'no connection and %s: signed out', async (_name, raw) => {
      onLine = false
      mockGetItem.mockReturnValue(raw)
      expect(await getDeviceUser()).toBeNull()
    })
})

describe('signOutDevice', () => {
  beforeEach(() => { mockSignOut.mockReset().mockResolvedValue({ error: null }) })

  it('online: one normal sign-out', async () => {
    await signOutDevice()
    expect(mockSignOut.mock.calls).toEqual([[undefined]])
  })

  it('the server cannot be told: the session is still removed from this device', async () => {
    mockSignOut.mockResolvedValueOnce({ error: new AuthRetryableFetchError('Failed to fetch', 0) })
    await signOutDevice()
    expect(mockSignOut).toHaveBeenLastCalledWith({ scope: 'local' })
  })

  it('no answer: does not keep the student waiting', async () => {
    jest.useFakeTimers()
    try {
      mockSignOut.mockReturnValueOnce(new Promise(() => undefined))
      const done = signOutDevice()
      await jest.advanceTimersByTimeAsync(5000)
      await done
      expect(mockSignOut).toHaveBeenLastCalledWith({ scope: 'local' })
    } finally {
      jest.useRealTimers()
    }
  })
})

describe('whenBackOnline', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())
  const settle = () => jest.advanceTimersByTimeAsync(0)

  it('waits for the connection, then runs once', async () => {
    onLine = false
    const task = jest.fn()
    whenBackOnline(task)
    await settle()
    expect(task).not.toHaveBeenCalled()
    onLine = true
    listeners.get('online')?.()
    await settle()
    expect(task).toHaveBeenCalledTimes(1)
    expect(listeners.size).toBe(0)
  })

  it('asks again while supabase-js still holds the failed renewal', async () => {
    mockGetSession.mockResolvedValue(unreachable)
    const task = jest.fn()
    whenBackOnline(task, 1000)
    await jest.advanceTimersByTimeAsync(20 * 60_000 + 500) // however long it takes
    expect(task).not.toHaveBeenCalled()
    mockGetSession.mockResolvedValue(live)
    await jest.advanceTimersByTimeAsync(1000)
    expect(task).toHaveBeenCalledTimes(1)
  })

  it('signed out while waiting: never runs', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null })
    const task = jest.fn()
    whenBackOnline(task, 1000)
    await jest.advanceTimersByTimeAsync(10_000)
    expect(task).not.toHaveBeenCalled()
    expect(listeners.size).toBe(0)
  })

  it('cancelled: never runs, and asks no more', async () => {
    mockGetSession.mockResolvedValue(unreachable)
    const task = jest.fn()
    const cancel = whenBackOnline(task, 1000)
    await settle()
    cancel()
    mockGetSession.mockClear().mockResolvedValue(live)
    await jest.advanceTimersByTimeAsync(10_000)
    expect(task).not.toHaveBeenCalled()
    expect(mockGetSession).not.toHaveBeenCalled()
  })
})
