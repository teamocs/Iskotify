import { renderHook } from '@testing-library/react-native'
import { Platform } from 'react-native'
import { usePreventLeave } from '../usePreventLeave'
import { setWebDialogHost } from '../../utils/confirmAction'

const mockUsePreventRemove = jest.fn()
jest.mock('@react-navigation/native', () => ({
  usePreventRemove: (...args: unknown[]) => mockUsePreventRemove(...args),
}))

describe('usePreventLeave', () => {
  beforeEach(() => jest.clearAllMocks())

  it('forwards `shouldPrevent` straight to usePreventRemove', () => {
    renderHook(() => usePreventLeave(true, () => {}))
    expect(mockUsePreventRemove).toHaveBeenCalledWith(true, expect.any(Function))
  })

  it('invokes onAttemptLeave when React Navigation reports a blocked removal (gesture, hardware back, or router.back())', () => {
    const onAttemptLeave = jest.fn()
    renderHook(() => usePreventLeave(true, onAttemptLeave))
    const callback = mockUsePreventRemove.mock.calls[0]![1] as () => void
    expect(onAttemptLeave).not.toHaveBeenCalled()
    callback()
    expect(onAttemptLeave).toHaveBeenCalledTimes(1)
  })

  it('passes shouldPrevent=false through unchanged (e.g. once results are shown)', () => {
    renderHook(() => usePreventLeave(false, () => {}))
    expect(mockUsePreventRemove).toHaveBeenCalledWith(false, expect.any(Function))
  })

  it('closes an open question when the run ends by itself, and when the screen goes', () => {
    const show = jest.fn()
    const unregister = setWebDialogHost(show)
    const hook = renderHook(({ on }: { on: boolean }) => usePreventLeave(on, () => {}), { initialProps: { on: true } })
    expect(show).not.toHaveBeenCalled()
    hook.rerender({ on: false })
    expect(show).toHaveBeenCalledTimes(1)
    expect(show).toHaveBeenCalledWith(null)
    hook.rerender({ on: true })
    hook.unmount()
    expect(show).toHaveBeenCalledTimes(2)
    unregister()
  })

  it('web: a blocked browser Back gets its address back; a blocked in-app back changes nothing', () => {
    const os = Platform.OS
    const realWindow = (global as any).window
    Platform.OS = 'web'
    const win = { location: { href: 'https://app/practice/diagnostic' }, history: { forward: jest.fn() } }
    ;(global as any).window = win
    try {
      const onAttemptLeave = jest.fn()
      const hook = renderHook(() => usePreventLeave(true, onAttemptLeave))
      const blocked = mockUsePreventRemove.mock.calls[0]![1] as () => void
      blocked() // the X button: the address never moved
      expect(win.history.forward).not.toHaveBeenCalled()
      win.location.href = 'https://app/practice'
      blocked() // the browser's Back
      expect(win.history.forward).toHaveBeenCalledTimes(1)
      expect(onAttemptLeave).toHaveBeenCalledTimes(2)
      hook.unmount()
    } finally {
      Platform.OS = os
      ;(global as any).window = realWindow
    }
  })
})
