/** Reading the permission and hearing taps (hooks/useNotifications, components/NotificationTaps). */
type Response = { actionIdentifier: string; notification: { request: { identifier: string } } }
const mockN = {
  setNotificationHandler: jest.fn(),
  DEFAULT_ACTION_IDENTIFIER: 'default',
  getPermissionsAsync: jest.fn(),
  getLastNotificationResponse: jest.fn<Response | null, []>(() => null),
  clearLastNotificationResponse: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(),
}
jest.mock('expo-notifications', () => mockN)
jest.mock('expo-constants', () => ({ __esModule: true, default: { executionEnvironment: 'standalone' } }))
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }))

import { onNotificationTap, readNotificationPermission } from '../notifications'

const tapped = (identifier: string, actionIdentifier = 'default'): Response => ({ actionIdentifier, notification: { request: { identifier } } })

it.each([
  [{ status: 'granted', canAskAgain: true }, 'granted'],
  [{ status: 'undetermined', canAskAgain: true }, 'ask'],
  [{ status: 'denied', canAskAgain: true }, 'ask'],
  [{ status: 'denied', canAskAgain: false }, 'blocked'],
])('%j reads as %s', async (stored, expected) => {
  mockN.getPermissionsAsync.mockResolvedValue(stored)
  expect(await readNotificationPermission()).toBe(expected)
})

it('opens the tap that started the app once, then each later one, until unsubscribed', () => {
  const remove = jest.fn()
  let later: ((r: Response) => void) | undefined
  mockN.getLastNotificationResponse.mockReturnValueOnce(tapped('daily-practice'))
  mockN.addNotificationResponseReceivedListener.mockImplementation((cb: (r: Response) => void) => { later = cb; return { remove } })
  const open = jest.fn()
  const stop = onNotificationTap(open)
  expect(open.mock.calls).toEqual([['daily-practice']])
  expect(mockN.clearLastNotificationResponse).toHaveBeenCalledTimes(1)
  later!(tapped('exam-3d-upcat'))
  later!(tapped('exam-1d-upcat', 'dismissed'))
  expect(open.mock.calls).toEqual([['daily-practice'], ['exam-3d-upcat']])
  stop()
  expect(remove).toHaveBeenCalled()
})
