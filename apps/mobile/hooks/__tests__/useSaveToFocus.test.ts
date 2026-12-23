import { act, renderHook } from '@testing-library/react-native'
import { SAVE_FAILED, useSaveToFocus } from '../useSaveToFocus'

const mockConfirm = jest.fn()
jest.mock('../../utils/confirmAction', () => ({ confirmAction: (...a: unknown[]) => mockConfirm(...a) }))

const upcat = { slug: 'upcat', priority: 1, addedAt: 0, title: 'UPCAT', type: 'exam' }
function setup(over: { list?: typeof upcat[]; add?: jest.Mock; remove?: jest.Mock } = {}) {
  const addListing = over.add ?? jest.fn().mockResolvedValue(undefined)
  const removeListing = over.remove ?? jest.fn().mockResolvedValue(undefined)
  const focus = { focusListings: over.list ?? [], addListing, removeListing }
  return { addListing, removeListing, ...renderHook(() => useSaveToFocus(focus)) }
}
beforeEach(() => mockConfirm.mockClear())

describe('useSaveToFocus', () => {
  it('saves in one tap, says where it went, and Undo takes it out', async () => {
    const { result, addListing, removeListing } = setup()
    await act(async () => { result.current.toggle('upcat') })
    expect(addListing).toHaveBeenCalledWith('upcat')
    expect(result.current.message).toMatchObject({ text: 'Added to Focus. See it all in your profile.', actionLabel: 'Undo' })
    await act(async () => { result.current.message!.onAction!() })
    expect(removeListing).toHaveBeenCalledWith('upcat')
    expect(result.current.message!.text).toBe('Removed from Focus.')
  })

  it('a double tap saves once', async () => {
    const { result, addListing } = setup()
    await act(async () => { result.current.toggle('upcat'); result.current.toggle('upcat') })
    expect(addListing).toHaveBeenCalledTimes(1)
  })

  it('asks before taking a saved one out', async () => {
    const { result, removeListing } = setup({ list: [upcat] })
    await act(async () => { result.current.toggle('upcat') })
    expect(removeListing).not.toHaveBeenCalled()
    await act(async () => { mockConfirm.mock.calls[0][3]() })
    expect(removeListing).toHaveBeenCalledWith('upcat')
  })

  it('says when it could not be saved', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const { result } = setup({ add: jest.fn().mockRejectedValue(new Error('disk full')) })
    await act(async () => { result.current.toggle('upcat') })
    expect(result.current.message!.text).toBe(SAVE_FAILED)
    warn.mockRestore()
  })
})
