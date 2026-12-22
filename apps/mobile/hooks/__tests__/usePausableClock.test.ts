import { AppState } from 'react-native'
import { act, renderHook } from '@testing-library/react-native'
import { usePausableClock, CLOCK_SAVE_MS } from '../usePausableClock'

let change: ((s: string) => void) | null = null
const setState = (s: string) => { (AppState as { currentState: string }).currentState = s }
beforeEach(() => {
  jest.useFakeTimers()
  setState('active')
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (s: string) => void) => { change = cb; return { remove: jest.fn() } }) as never).mockClear()
})
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks() })

describe('usePausableClock', () => {
  it('pauses in the background and hands back the time away once', () => {
    const onReturn = jest.fn()
    const { result } = renderHook(() => usePausableClock(true, onReturn))
    expect(result.current.paused).toBe(false)
    act(() => change!('background'))
    expect(result.current.paused).toBe(true)
    act(() => { jest.advanceTimersByTime(90_000); change!('active') })
    expect(result.current.paused).toBe(false)
    expect(onReturn).toHaveBeenCalledTimes(1)
    expect(onReturn).toHaveBeenCalledWith(90_000)
  })

  it('a run that starts in a tab already hidden is paused from the start', () => {
    setState('background')
    const onReturn = jest.fn()
    const { result } = renderHook(() => usePausableClock(true, onReturn))
    expect(result.current.paused).toBe(true)
    act(() => { jest.advanceTimersByTime(5_000); change!('active') })
    expect(onReturn).toHaveBeenCalledWith(5_000)
  })

  it('asks for a save on pause, on return, and now and then while running, never while paused', () => {
    const { result } = renderHook(() => usePausableClock(true, jest.fn()))
    const start = result.current.saveTick
    act(() => { jest.advanceTimersByTime(CLOCK_SAVE_MS) })
    expect(result.current.saveTick).toBe(start + 1)
    act(() => change!('background'))
    expect(result.current.saveTick).toBe(start + 2)
    act(() => { jest.advanceTimersByTime(CLOCK_SAVE_MS * 3) })
    expect(result.current.saveTick).toBe(start + 2)
    act(() => change!('active'))
    expect(result.current.saveTick).toBe(start + 3)
  })

  it('a brief "inactive" (a system sheet) never pauses', () => {
    const { result } = renderHook(() => usePausableClock(true, jest.fn()))
    act(() => change!('inactive'))
    expect(result.current.paused).toBe(false)
  })

  it('does nothing for a clock that must keep running (a mock)', () => {
    renderHook(() => usePausableClock(false, jest.fn()))
    expect(AppState.addEventListener).not.toHaveBeenCalled()
  })
})
