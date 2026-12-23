import { act, renderHook } from '@testing-library/react-native'
import { MAX_SPIN_MS, useRefresh } from '../useRefresh'
import { markSyncDone, markSyncStart, resetSyncStatus } from '../../services/syncStatus'

const mockDb = {}
jest.mock('../useDb', () => ({ useDb: () => mockDb }))
const mockSync = jest.fn()
jest.mock('../../services/sync', () => ({ syncOnLaunch: (...a: unknown[]) => mockSync(...a) }))

/** A sync that ends when told to. */
function heldSync() {
  let finish = () => {}
  mockSync.mockImplementation(() => new Promise<void>(r => { finish = r }))
  return () => finish()
}

describe('useRefresh', () => {
  beforeEach(() => { resetSyncStatus(); mockSync.mockReset().mockResolvedValue(undefined) })

  it('shows what is saved first, then updates from the server and re-reads', async () => {
    const order: string[] = []
    mockSync.mockImplementation(async () => { order.push('sync') })
    const { result } = renderHook(() => useRefresh(() => { order.push('reload') }))
    await act(() => result.current.refresh())
    expect(order).toEqual(['reload', 'sync', 'reload'])
    expect(result.current.refreshing).toBe(false)
  })

  it('a second pull while one runs does nothing', async () => {
    const finish = heldSync()
    const { result } = renderHook(() => useRefresh(jest.fn()))
    await act(async () => { void result.current.refresh(); void result.current.refresh() })
    expect(result.current.refreshing).toBe(true)
    expect(mockSync).toHaveBeenCalledTimes(1)
    await act(async () => { finish() })
    expect(result.current.refreshing).toBe(false)
  })

  it('waits for a sync that is already running instead of starting another', async () => {
    markSyncStart()
    const reload = jest.fn()
    const { result } = renderHook(() => useRefresh(reload))
    await act(async () => { void result.current.refresh() })
    expect(mockSync).not.toHaveBeenCalled()
    expect(reload).toHaveBeenCalledTimes(1)
    await act(async () => { markSyncDone() })
    expect(reload).toHaveBeenCalledTimes(2)
    expect(result.current.refreshing).toBe(false)
  })

  it('lets go of the spinner on a slow connection, and still updates when the sync lands', async () => {
    jest.useFakeTimers()
    const finish = heldSync()
    const reload = jest.fn()
    const { result } = renderHook(() => useRefresh(reload))
    await act(async () => { void result.current.refresh() })
    await act(async () => { jest.advanceTimersByTime(MAX_SPIN_MS) })
    expect(result.current.refreshing).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
    await act(async () => { finish() })
    expect(reload).toHaveBeenCalledTimes(2)
    jest.useRealTimers()
  })

  it('stops the spinner when the re-read fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const { result } = renderHook(() => useRefresh(() => Promise.reject(new Error('no'))))
    await act(() => result.current.refresh())
    expect(result.current.refreshing).toBe(false)
    warn.mockRestore()
  })
})
