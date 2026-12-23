import { renderHook } from '@testing-library/react-native'
import { useNextStep } from '../useNextStep'

let mockStep: { kind: string; reason?: string } = { kind: 'loading' }
let mockFocused = true
const mockSuccess = jest.fn()
jest.mock('../../utils/todayNextStep', () => ({ pickNextStep: () => mockStep }))
jest.mock('../../lib/haptics', () => ({ success: () => mockSuccess() }))
jest.mock('../useStudyPlan', () => ({ useStudyPlan: () => ({ items: [], loading: false, error: null, tomorrowItemCount: Math.random() }) }))
jest.mock('../useUnfinishedMocks', () => ({ useUnfinishedMocks: () => ({ resume: null }) }))
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }))

const show = (step: typeof mockStep, focused = true) => { mockStep = step; mockFocused = focused }
const DONE = { kind: 'done', reason: 'complete' }

describe('finishing the day', () => {
  beforeEach(() => mockSuccess.mockClear())

  it('is not felt when the day was already done on opening', () => {
    show(DONE)
    renderHook(() => useNextStep(new Map()))
    expect(mockSuccess).not.toHaveBeenCalled()
  })

  it('is felt once, on the tab the student comes back to', () => {
    show({ kind: 'task' })
    const today = renderHook(() => useNextStep(new Map()))
    const practice = renderHook(() => useNextStep(new Map()))
    show(DONE, false)
    today.rerender({}); practice.rerender({})
    expect(mockSuccess).not.toHaveBeenCalled()
    show(DONE, true)
    today.rerender({}); practice.rerender({})
    expect(mockSuccess).toHaveBeenCalledTimes(1)

    // The other tab still held the old step, then caught up.
    show({ kind: 'task' })
    practice.rerender({})
    show(DONE)
    practice.rerender({})
    expect(mockSuccess).toHaveBeenCalledTimes(1)
  })
})
