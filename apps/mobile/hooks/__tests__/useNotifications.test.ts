import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { AppState } from 'react-native'
import { renderHook, waitFor, act } from '@testing-library/react-native'
import * as schema from '../../db/schema'
import { CREATE_SQL, MIGRATIONS } from '../../db/client'
import type { DrizzleClient } from '../../db/client'
import { useNotifications } from '../useNotifications'

// useNotifications() reads its db via useDb() — stub it so each test gets its
// own controllable in-memory db (same pattern as useRecordSrs.test.ts).
let mockDb: DrizzleClient | null = null
jest.mock('../useDb', () => ({ useDb: () => mockDb }))

jest.mock('expo-router', () => ({ useFocusEffect: (cb: () => void | (() => void)) => require('react').useEffect(cb, [cb]) }))

const LISTINGS = [{ slug: 'upcat', title: 'UPCAT', examDate: null, deadline: null }]
const mockReadPermission = jest.fn().mockResolvedValue('granted')
const mockRequestPermissions = jest.fn()
const mockSchedule = jest.fn().mockResolvedValue(undefined)
const mockCancelAll = jest.fn().mockResolvedValue(undefined)
jest.mock('../../services/notifications', () => ({
  readNotificationPermission: () => mockReadPermission(),
  requestNotificationPermissions: (...args: unknown[]) => mockRequestPermissions(...args),
  scheduleIskotifyNotifications: (...args: unknown[]) => mockSchedule(...args),
  cancelAllIskotifyNotifications: (...args: unknown[]) => mockCancelAll(...args),
}))

function makeDb(): DrizzleClient {
  const raw = new Database(':memory:')
  raw.exec(CREATE_SQL)
  for (const sql of MIGRATIONS) { try { raw.exec(sql) } catch { /* dup column/table on re-run */ } }
  return drizzle(raw, { schema }) as unknown as DrizzleClient
}

// Finding 2 regression: setReminderHour/toggleWeeklySummary used to call
// scheduleIskotifyNotifications directly, bypassing requestNotificationPermissions
// — unlike the sibling schedule()/toggle(), which always gate on it first. A
// user whose OS permission was never granted (or was revoked) would silently
// reschedule against an ungranted permission.
describe('useNotifications — permission gate (Finding 2 regression)', () => {
  afterEach(() => {
    mockDb = null
    mockRequestPermissions.mockReset()
    mockSchedule.mockReset()
    mockCancelAll.mockReset()
  })

  it('setReminderHour requests permission before rescheduling, and skips scheduling when denied', async () => {
    mockDb = makeDb()
    mockRequestPermissions.mockResolvedValue(false)
    const { result } = renderHook(() => useNotifications(LISTINGS))
    await waitFor(() => expect(result.current.ready).toBe(true))

    await act(async () => { await result.current.setReminderHour(14, []) })

    expect(mockRequestPermissions).toHaveBeenCalledTimes(1)
    expect(mockSchedule).not.toHaveBeenCalled()
  })

  it('setReminderHour reschedules once permission is granted', async () => {
    mockDb = makeDb()
    mockRequestPermissions.mockResolvedValue(true)
    const { result } = renderHook(() => useNotifications(LISTINGS))
    await waitFor(() => expect(result.current.ready).toBe(true))

    await act(async () => { await result.current.setReminderHour(14, []) })

    expect(mockRequestPermissions).toHaveBeenCalledTimes(1)
    expect(mockSchedule).toHaveBeenCalledWith([], expect.objectContaining({ dailyReminderHour: 14 }))
  })

  it('toggleWeeklySummary requests permission before rescheduling, and skips scheduling when denied', async () => {
    mockDb = makeDb()
    mockRequestPermissions.mockResolvedValue(false)
    const { result } = renderHook(() => useNotifications(LISTINGS))
    await waitFor(() => expect(result.current.ready).toBe(true))

    await act(async () => { await result.current.toggleWeeklySummary([]) })

    expect(mockRequestPermissions).toHaveBeenCalledTimes(1)
    expect(mockSchedule).not.toHaveBeenCalled()
  })

  it('toggleWeeklySummary reschedules once permission is granted', async () => {
    mockDb = makeDb()
    mockRequestPermissions.mockResolvedValue(true)
    const { result } = renderHook(() => useNotifications(LISTINGS))
    await waitFor(() => expect(result.current.ready).toBe(true))

    await act(async () => { await result.current.toggleWeeklySummary([]) })

    expect(mockRequestPermissions).toHaveBeenCalledTimes(1)
    expect(mockSchedule).toHaveBeenCalledWith([], expect.objectContaining({ weeklySummaryEnabled: false }))
  })
})

describe('useNotifications: what the phone allows', () => {
  let raw: DrizzleClient
  const saved = async () => (await raw.select().from(schema.userSettings))[0]!
  let onAppState: ((s: string) => void) | undefined
  beforeEach(async () => {
    raw = mockDb = makeDb()
    await raw.insert(schema.userSettings).values({ id: 1 }).onConflictDoNothing()
    mockReadPermission.mockReset().mockResolvedValue('granted')
    mockRequestPermissions.mockReset().mockResolvedValue(true)
    mockSchedule.mockReset().mockResolvedValue(undefined)
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (s: string) => void) => {
      onAppState = cb
      return { remove: jest.fn() }
    }) as never)
  })
  afterEach(() => { jest.restoreAllMocks(); mockDb = null })

  it('is off and blocked while the phone refuses, whatever the saved switch says', async () => {
    mockReadPermission.mockResolvedValue('blocked')
    const { result } = renderHook(() => useNotifications(LISTINGS))
    await waitFor(() => expect(result.current.blocked).toBe(true))
    expect(result.current.enabled).toBe(false)
  })

  it('is off, not blocked, before the phone has been asked', async () => {
    mockReadPermission.mockResolvedValue('ask')
    const { result } = renderHook(() => useNotifications(LISTINGS))
    await waitFor(() => expect(result.current.enabled).toBe(false))
    expect(result.current.blocked).toBe(false)
  })

  it('a refusal says so; allowing it in Settings turns the reminders on when they come back', async () => {
    mockReadPermission.mockResolvedValue('ask')
    mockRequestPermissions.mockResolvedValue(false)
    const { result } = renderHook(() => useNotifications(LISTINGS))
    await waitFor(() => expect(result.current.enabled).toBe(false))
    await act(async () => { await result.current.toggle(LISTINGS) })
    expect(result.current.blocked).toBe(true)
    expect((await saved()).notificationsEnabled).toBe(true) // their choice is kept
    expect(mockSchedule).not.toHaveBeenCalled()

    mockReadPermission.mockResolvedValue('granted')
    mockRequestPermissions.mockResolvedValue(true)
    await act(async () => { onAppState!('active') })
    await waitFor(() => expect(result.current.enabled).toBe(true))
    expect(result.current.blocked).toBe(false)
    expect((await saved()).notificationsEnabled).toBe(true)
    await waitFor(() => expect(mockSchedule).toHaveBeenCalledWith(LISTINGS, { dailyReminderHour: 9, weeklySummaryEnabled: true }))
  })

  it('a phone that allows reminders later, on a fresh screen, gets them scheduled', async () => {
    mockReadPermission.mockResolvedValue('blocked')
    const { result } = renderHook(() => useNotifications(LISTINGS))
    await waitFor(() => expect(result.current.blocked).toBe(true))
    mockReadPermission.mockResolvedValue('granted')
    await act(async () => { onAppState!('active') })
    expect(result.current.enabled).toBe(true)
    expect(mockSchedule).toHaveBeenCalledTimes(1)
    await act(async () => { onAppState!('active') })
    expect(mockSchedule).toHaveBeenCalledTimes(1)
  })

  it('schedules with the hour saved by another screen, not the one it first read', async () => {
    const { result } = renderHook(() => useNotifications(LISTINGS))
    await waitFor(() => expect(result.current.ready).toBe(true))
    await raw.update(schema.userSettings).set({ dailyReminderHour: 19 })
    await act(async () => { await result.current.schedule([]) })
    expect(mockSchedule).toHaveBeenCalledWith([], { dailyReminderHour: 19, weeklySummaryEnabled: true })
  })
})
