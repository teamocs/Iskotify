import { Platform } from 'react-native'
import { registerServiceWorker } from '../serviceWorker'

const register = jest.fn()
const realOS = Platform.OS
const g = globalThis as unknown as { __DEV__: boolean }
const realNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
const setNavigator = (value: unknown) => Object.defineProperty(globalThis, 'navigator', { configurable: true, value })

beforeEach(() => {
  register.mockReset().mockResolvedValue({})
  Platform.OS = 'web'
  g.__DEV__ = false
  setNavigator({ serviceWorker: { register } })
})
afterAll(() => {
  Platform.OS = realOS
  g.__DEV__ = true
  if (realNavigator) Object.defineProperty(globalThis, 'navigator', realNavigator)
})

it('registers in a production web build', () => {
  registerServiceWorker()
  expect(register).toHaveBeenCalledWith('/sw.js')
})

it('does nothing in development, on native, or in a browser without service workers', () => {
  g.__DEV__ = true
  registerServiceWorker()
  g.__DEV__ = false
  Platform.OS = 'android'
  registerServiceWorker()
  Platform.OS = 'web'
  setNavigator({})
  registerServiceWorker()
  expect(register).not.toHaveBeenCalled()
})

it('a refused registration is only logged', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  register.mockRejectedValue(new Error('blocked'))
  registerServiceWorker()
  await new Promise(r => setTimeout(r, 0))
  expect(warn).toHaveBeenCalled()
  warn.mockRestore()
})
