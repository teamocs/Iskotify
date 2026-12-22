import React from 'react'
import { render, screen } from '@testing-library/react-native'
import CourseCareerDetailScreen from '../[courseId]'
import CareerCountryScreen from '../country/[code]'

jest.mock('@lineiconshq/react-native-lineicons', () => ({ Lineicons: () => null }))
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: () => ({ courseId: 'nursing', code: 'CA' }),
}))
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('../../../components/ui/ScreenScroll', () => ({ ScreenScroll: ({ children }: any) => children }))

// Every query on an empty device answers with no rows, however it ends.
const mockDb = {
  select: () => ({ from: () => Object.assign(Promise.resolve([]), { where: () => Object.assign(Promise.resolve([]), { limit: async () => [] }) }) }),
}
jest.mock('../../../hooks/useDb', () => ({ useDb: () => mockDb }))
let mockSyncedAt = 0
jest.mock('../../../services/questionBank', () => ({ readQuestionBank: async () => ({ size: 0, syncedAt: mockSyncedAt }) }))

describe.each([
  ['course', CourseCareerDetailScreen],
  ['country', CareerCountryScreen],
])('a link to a career %s', (word, PageScreen) => {
  it('before the first download says it is on its way', async () => {
    mockSyncedAt = 0
    render(<PageScreen />)
    expect(await screen.findByText(`Getting this ${word} ready`)).toBeTruthy()
    expect(screen.queryByText(`We couldn't find this ${word}`)).toBeNull()
  })

  it('after it, says it could not be found', async () => {
    mockSyncedAt = 1
    render(<PageScreen />)
    expect(await screen.findByText(`We couldn't find this ${word}`)).toBeTruthy()
  })
})
