import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import { loadAnswerStyle, useAnswerStyle } from '../useAnswerStyle'

describe('useAnswerStyle', () => {
  beforeEach(() => AsyncStorage.clear())

  it('shows answers as you go until the student chooses, then remembers the choice', async () => {
    expect(await loadAnswerStyle()).toBe('as-you-go')
    const first = renderHook(() => useAnswerStyle())
    act(() => first.result.current[1]('at-end'))
    expect(first.result.current[0]).toBe('at-end')
    expect(await loadAnswerStyle()).toBe('at-end')
    const later = renderHook(() => useAnswerStyle())
    await waitFor(() => expect(later.result.current[0]).toBe('at-end'))
  })

  it('a screen that is already open follows a change made on another', async () => {
    const practiceTab = renderHook(() => useAnswerStyle())
    const settings = renderHook(() => useAnswerStyle())
    await act(async () => {})
    act(() => settings.result.current[1]('at-end'))
    expect(practiceTab.result.current[0]).toBe('at-end')
  })

  it('falls back to as you go when storage cannot be read', async () => {
    ;(AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('blocked'))
    expect(await loadAnswerStyle()).toBe('as-you-go')
  })
})
