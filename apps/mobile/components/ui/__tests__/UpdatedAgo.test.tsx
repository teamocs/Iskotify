import { act, render, screen } from '@testing-library/react-native'
import { UpdatedAgo } from '../UpdatedAgo'
import { markUpdated, resetSyncStatus } from '../../../services/syncStatus'

describe('UpdatedAgo', () => {
  beforeEach(() => { resetSyncStatus(); jest.useFakeTimers() })
  afterEach(() => { jest.useRealTimers() })

  it('says nothing until the update time is known, then keeps the time current', () => {
    render(<UpdatedAgo />)
    expect(screen.queryByText(/Updated/)).toBeNull()
    act(() => markUpdated(Date.now()))
    expect(screen.getByText('Updated just now')).toBeTruthy()
    act(() => { jest.advanceTimersByTime(2 * 60_000) })
    expect(screen.getByText('Updated 2 min ago')).toBeTruthy()
  })
})
