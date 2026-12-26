import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native'
import { RequirementsChecklist } from '../RequirementsChecklist'
import { aria } from '../../test-utils/aria'

jest.mock('@lineiconshq/react-native-lineicons', () => ({ Lineicons: () => null }))
jest.mock('../../hooks/useDb', () => {
  const db = {}
  return { useDb: () => db }
})
jest.mock('../../services/coachQueue', () => ({
  getAcquiredRequirementIndices: jest.fn().mockResolvedValue([1]),
  toggleRequirement: jest.fn().mockResolvedValue(undefined),
}))

const docs = (n: number) => Array.from({ length: n }, (_, i) => `Document ${i + 1}`)

describe('RequirementsChecklist', () => {
  it('a long list starts as its count and still reports what is already ticked', async () => {
    const onCount = jest.fn()
    render(<RequirementsChecklist listingSlug="x" requirements={docs(6)} collapsible onAcquiredCountChange={onCount} />)
    await waitFor(() => expect(onCount).toHaveBeenLastCalledWith(1, 6))
    const toggle = screen.getByRole('button', { name: 'Show all 6 requirements' })
    expect(aria(toggle, 'aria-expanded')).toBe(false)
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)

    fireEvent.press(toggle)
    expect(screen.getAllByRole('checkbox').map(c => aria(c, 'aria-checked'))).toEqual([false, true, false, false, false, false])
    expect(aria(screen.getByRole('button', { name: 'Hide 6 requirements' }), 'aria-expanded')).toBe(true)
  })

  it.each([['a short list', 4, true], ['a list not asked to fold', 9, false]])('%s is open', async (_name, n, collapsible) => {
    const onCount = jest.fn()
    render(<RequirementsChecklist listingSlug="x" requirements={docs(n)} collapsible={collapsible} onAcquiredCountChange={onCount} />)
    await waitFor(() => expect(onCount).toHaveBeenLastCalledWith(1, n))
    expect(screen.getAllByRole('checkbox')).toHaveLength(n)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
