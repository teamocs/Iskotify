import { Platform } from 'react-native'
import * as Haptics from 'expo-haptics'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { loadVibration, selection, setVibrationOn, success, vibrationOn } from '../haptics'

const selectionAsync = Haptics.selectionAsync as jest.Mock

describe('haptics.selection()', () => {
  const os = Platform.OS
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
    selectionAsync.mockReset()
    selectionAsync.mockResolvedValue(undefined)
  })

  it('plays the selection tick on native', () => {
    selection()
    expect(selectionAsync).toHaveBeenCalledTimes(1)
  })

  it('is a no-op on web', () => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true })
    selection()
    expect(selectionAsync).not.toHaveBeenCalled()
  })

  it('never throws, whether the module throws or rejects', async () => {
    selectionAsync.mockImplementation(() => { throw new Error('no haptics engine') })
    expect(() => selection()).not.toThrow()
    selectionAsync.mockReset()
    selectionAsync.mockRejectedValue(new Error('rejected'))
    expect(() => selection()).not.toThrow()
    await Promise.resolve()
  })
})

describe('haptics.success()', () => {
  const os = Platform.OS
  afterEach(() => { Object.defineProperty(Platform, 'OS', { value: os, configurable: true }) })

  it('plays the success pattern on native only', () => {
    const notify = Haptics.notificationAsync as jest.Mock
    success()
    expect(notify).toHaveBeenCalledWith('success')
    notify.mockClear()
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true })
    success()
    expect(notify).not.toHaveBeenCalled()
  })
})

describe('the vibration setting', () => {
  const notify = Haptics.notificationAsync as jest.Mock
  afterEach(async () => { await AsyncStorage.clear(); await loadVibration() })

  it('is on until turned off, then nothing vibrates', () => {
    expect(vibrationOn()).toBe(true)
    setVibrationOn(false)
    selectionAsync.mockClear()
    notify.mockClear()
    selection()
    success()
    expect(selectionAsync).not.toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
  })

  it('is remembered on this device', async () => {
    await AsyncStorage.setItem('settings:vibration', 'off')
    await loadVibration()
    expect(vibrationOn()).toBe(false)
  })
})
