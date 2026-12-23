import { renderHook, waitFor } from '@testing-library/react-native'
import { useUnfinishedMocks } from '../useUnfinishedMocks'

const mockDb = {}
jest.mock('../useDb', () => ({ useDb: () => mockDb }))
jest.mock('expo-router', () => ({
  useFocusEffect: (cb: () => void) => { require('react').useEffect(cb, [cb]) },
}))
jest.mock('../../services/queryCache', () => ({ cachedQuery: (_k: string, _t: number, f: () => Promise<unknown>) => f() }))
const mockRunnable = jest.fn()
jest.mock('../../services/examBlueprints', () => ({ listRunnableBlueprints: () => mockRunnable() }))
const mockSaved = jest.fn()
jest.mock('../../services/examRuns', () => ({ listUnfinishedExams: () => mockSaved() }))

const run = (o = {}) => ({ answered: 1, total: 4, expired: false, timed: true, sprint: false, updatedAt: 1, ...o })

describe('useUnfinishedMocks', () => {
  beforeEach(() => {
    mockRunnable.mockReset().mockResolvedValue([{ slug: 'upcat', acronym: 'UPCAT' }])
    mockSaved.mockReset().mockResolvedValue(new Map())
  })

  it('offers the saved mock by its name, and drops one that can no longer be opened', async () => {
    mockSaved.mockResolvedValue(new Map([['upcat', run()], ['withdrawn', run({ updatedAt: 9 })]]))
    const { result } = renderHook(() => useUnfinishedMocks())
    expect(result.current.resume).toBeUndefined()
    await waitFor(() => expect(result.current.resume).toMatchObject({ slug: 'upcat', title: 'UPCAT' }))
    expect([...result.current.runs.keys()]).toEqual(['upcat'])
  })

  it('does not look up mocks when nothing is unfinished', async () => {
    const { result } = renderHook(() => useUnfinishedMocks())
    await waitFor(() => expect(result.current.resume).toBeNull())
    expect(mockRunnable).not.toHaveBeenCalled()
  })

  it('a failed read never holds the next step back', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    mockSaved.mockRejectedValue(new Error('db'))
    const { result } = renderHook(() => useUnfinishedMocks())
    await waitFor(() => expect(result.current.resume).toBeNull())
    warn.mockRestore()
  })
})
