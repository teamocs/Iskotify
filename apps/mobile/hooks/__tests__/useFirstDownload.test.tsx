import { act, renderHook, waitFor } from '@testing-library/react-native'
import { _clearForTests, invalidate } from '../../services/queryCache'
import { useFirstDownload } from '../useFirstDownload'

const mockDb = {}
jest.mock('../useDb', () => ({ useDb: () => mockDb }))
let mockBank: { size: number; syncedAt: number } | Error
jest.mock('../../services/questionBank', () => ({
  readQuestionBank: async () => { if (mockBank instanceof Error) throw mockBank; return mockBank },
}))

beforeEach(() => _clearForTests())

function open(empty = true) {
  const reload = jest.fn()
  const view = renderHook(({ e }: { e: boolean }) => useFirstDownload(e, reload), { initialProps: { e: empty } })
  return { ...view, reload }
}

it('before the first sync it is downloading, and reloads when the questions arrive', async () => {
  mockBank = { size: 0, syncedAt: 0 }
  const { result, reload } = open()
  expect(result.current).toBe('checking')
  await waitFor(() => expect(result.current).toBe('downloading'))
  expect(reload).not.toHaveBeenCalled()

  mockBank = { size: 40, syncedAt: 0 } // the exams land first
  await act(async () => invalidate(''))
  expect(reload).toHaveBeenCalledTimes(1)
  mockBank = { size: 90, syncedAt: 1 } // then everything else
  await act(async () => invalidate(''))
  expect(reload).toHaveBeenCalledTimes(2)
  expect(result.current).toBe('settled')
})

it('when the questions are here it looks once more, then settles without looping', async () => {
  mockBank = { size: 90, syncedAt: 1 }
  const { result, reload, rerender } = open()
  await waitFor(() => expect(result.current).toBe('settled'))
  expect(reload).toHaveBeenCalledTimes(1)
  // The screen reloads and still finds nothing.
  rerender({ e: false })
  rerender({ e: true })
  await act(async () => invalidate(''))
  expect(reload).toHaveBeenCalledTimes(1)
  // A later sync may have brought it, even with the same number of questions.
  mockBank = { size: 90, syncedAt: 2 }
  await act(async () => invalidate(''))
  expect(reload).toHaveBeenCalledTimes(2)
  expect(reload.mock.calls).toEqual([[true], [false]]) // the second one refreshes a settled page in place
})

it('does nothing while the screen has something to serve', async () => {
  mockBank = { size: 90, syncedAt: 1 }
  const { result, reload } = open(false)
  await act(async () => invalidate(''))
  expect(result.current).toBe('checking')
  expect(reload).not.toHaveBeenCalled()
})

it('settles when the bank cannot be read, so the page is never stuck loading', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  mockBank = new Error('disk')
  const { result } = open()
  await waitFor(() => expect(result.current).toBe('settled'))
})
