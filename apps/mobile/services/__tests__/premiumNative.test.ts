/**
 * P3 Full Access, Android: the RevenueCat (Google Play) side. The module under
 * test is services/premium.native.ts; react-native-purchases is the manual mock.
 */
type Mocked = Record<'configure' | 'logIn' | 'logOut' | 'isAnonymous' | 'getAppUserID' | 'getOfferings' | 'purchasePackage' | 'restorePurchases' | 'getCustomerInfo', jest.Mock>
// The module registry is reset per load(), so P is re-bound to that load's mock.
let P: Mocked

import { NETWORK_ERROR } from '../premiumTypes'

const RN = { Platform: { OS: 'android' } }
jest.mock('react-native', () => RN)

function load() {
  let mod!: typeof import('../premium.native')
  jest.isolateModules(() => {
    mod = require('../premium.native')
    P = require('react-native-purchases').default
  })
  return mod
}

const premiumInfo = () => ({ entitlements: { active: { premium: { identifier: 'premium', isActive: true } }, all: {} } })
const freeInfo = () => ({ entitlements: { active: {}, all: {} } })
const pkgFor = (id: string, priceString: string) =>
  ({ identifier: id, product: { priceString, pricePerMonthString: '₱100.00', identifier: `iskotify_full_access:prepaid-${id}` } })
const pkg = pkgFor('12m', '₱999.00')
const offering = { current: { availablePackages: [pkgFor('4m', '₱449.00'), pkgFor('8m', '₱699.00'), pkg] }, all: {} }

beforeEach(() => {
  jest.clearAllMocks()
  RN.Platform.OS = 'android'
  process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY = 'goog_test'
  jest.spyOn(console, 'warn').mockImplementation(() => {})
})
afterAll(() => { delete process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY })

describe('configure', () => {
  it('configures RevenueCat on Android with the Android key, once', () => {
    const m = load()
    m.configureStore()
    m.configureStore()
    expect(P.configure).toHaveBeenCalledTimes(1)
    expect(P.configure).toHaveBeenCalledWith(expect.objectContaining({ apiKey: 'goog_test' }))
  })

  it('does nothing without a key or off Android, and every call then stays quiet', async () => {
    delete process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY
    let m = load()
    m.configureStore()
    expect(P.configure).not.toHaveBeenCalled()
    expect(await m.getPlanPrices()).toEqual({})
    expect(m.INITIAL_PRICES).toEqual({})
    await m.storeLogIn('u1')
    expect(P.logIn).not.toHaveBeenCalled()

    process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY = 'goog_test'
    RN.Platform.OS = 'ios'
    m = load()
    m.configureStore()
    expect(P.configure).not.toHaveBeenCalled()
  })

  it('reports the store as unavailable on iOS and without a key, so no purchase is offered', () => {
    RN.Platform.OS = 'ios'
    let m = load()
    m.configureStore()
    expect(m.storeAvailable()).toBe(false)

    RN.Platform.OS = 'android'
    delete process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY
    m = load()
    m.configureStore()
    expect(m.storeAvailable()).toBe(false)

    process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY = 'goog_test'
    m = load()
    m.configureStore()
    expect(m.storeAvailable()).toBe(true)
  })

  it('uses a Test Store key only in dev builds (release builds crash on one)', () => {
    const g = globalThis as { __DEV__?: boolean }
    const dev = g.__DEV__
    process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY = 'test_key'
    try {
      g.__DEV__ = false
      let m = load()
      m.configureStore()
      expect(P.configure).not.toHaveBeenCalled()
      expect(m.storeAvailable()).toBe(false)

      g.__DEV__ = true
      m = load()
      m.configureStore()
      expect(P.configure).toHaveBeenCalledWith(expect.objectContaining({ apiKey: 'test_key' }))
    } finally {
      g.__DEV__ = dev
    }
  })
})

describe('identity', () => {
  it('logs the Supabase user in (app_user_id = user id), once per user', async () => {
    const m = load()
    m.configureStore()
    await m.storeLogIn('u1')
    await m.storeLogIn('u1')
    expect(P.logIn).toHaveBeenCalledTimes(1)
    expect(P.logIn).toHaveBeenCalledWith('u1')
    await m.storeLogIn('u2')
    expect(P.logIn).toHaveBeenLastCalledWith('u2')
  })

  it('reports whether the logIn worked, and retries a failed one', async () => {
    const m = load()
    m.configureStore()
    P.logIn.mockRejectedValueOnce(new Error('offline'))
    expect(await m.storeLogIn('u1')).toBe(false)
    expect(await m.storeLogIn('u1')).toBe(true)
    expect(P.logIn).toHaveBeenCalledTimes(2)
  })

  it('logs out on sign-out, but not an anonymous user (RevenueCat would throw)', async () => {
    const m = load()
    m.configureStore()
    await m.storeLogIn('u1')
    await m.storeLogOut()
    expect(P.logOut).toHaveBeenCalledTimes(1)
    P.isAnonymous.mockResolvedValueOnce(true)
    await m.storeLogOut()
    expect(P.logOut).toHaveBeenCalledTimes(1)
  })
})

describe('price', () => {
  it("shows the store's own prices, each on its plan", async () => {
    const m = load()
    m.configureStore()
    P.getOfferings.mockResolvedValueOnce(offering)
    expect(await m.getPlanPrices()).toEqual({
      '4m': { price: '₱449.00', perMonth: '₱100.00' },
      '8m': { price: '₱699.00', perMonth: '₱100.00' },
      '12m': { price: '₱999.00', perMonth: '₱100.00' },
    })
  })

  it('leaves out a plan the store does not offer (never the web price)', async () => {
    const m = load()
    m.configureStore()
    P.getOfferings.mockResolvedValueOnce({ current: { availablePackages: [pkg, pkgFor('24m', '₱1.00')] }, all: {} })
    expect(Object.keys(await m.getPlanPrices())).toEqual(['12m'])
  })
})

describe('purchase', () => {
  it('never exposes the store customer info as an access decision', () => {
    const m = load() as unknown as Record<string, unknown>
    expect(m.storeHasPremium).toBeUndefined()
  })

  it('never sells another plan in place of a missing one', async () => {
    const m = load()
    m.configureStore()
    P.getOfferings.mockResolvedValueOnce({ current: { availablePackages: [pkg] }, all: {} })
    expect((await m.purchaseFullAccess('u1', '4m')).status).toBe('error')
    expect(P.purchasePackage).not.toHaveBeenCalled()
  })

  it('buys the chosen plan as the signed-in user', async () => {
    const m = load()
    m.configureStore()
    P.getOfferings.mockResolvedValueOnce(offering)
    P.purchasePackage.mockResolvedValueOnce({ customerInfo: premiumInfo(), productIdentifier: 'full_access' })
    expect(await m.purchaseFullAccess('u1', '12m')).toEqual({ status: 'success' })
    expect(P.logIn).toHaveBeenCalledWith('u1')
    expect(P.purchasePackage).toHaveBeenCalledWith(pkg)
  })

  it('treats a cancelled purchase silently', async () => {
    const m = load()
    m.configureStore()
    P.getOfferings.mockResolvedValueOnce(offering)
    P.purchasePackage.mockRejectedValueOnce(Object.assign(new Error('cancelled'), { userCancelled: true, code: '1' }))
    expect(await m.purchaseFullAccess('u1', '12m')).toEqual({ status: 'cancelled' })
  })

  it('reports a failed purchase and a missing product', async () => {
    const m = load()
    m.configureStore()
    P.getOfferings.mockResolvedValueOnce(offering)
    P.purchasePackage.mockRejectedValueOnce(Object.assign(new Error('boom'), { userCancelled: false, code: '2' }))
    expect((await m.purchaseFullAccess('u1', '12m')).status).toBe('error')
    P.getOfferings.mockResolvedValueOnce({ current: null, all: {} })
    expect((await m.purchaseFullAccess('u1', '12m')).status).toBe('error')
  })

  it('never buys under another RevenueCat user when the logIn failed', async () => {
    const m = load()
    m.configureStore()
    P.getOfferings.mockResolvedValue(offering)
    P.logIn.mockRejectedValueOnce(new Error('offline'))
    expect(await m.purchaseFullAccess('u1', '12m')).toEqual({ status: 'error', message: NETWORK_ERROR })
    expect(P.purchasePackage).not.toHaveBeenCalled()
  })

  it('never buys when RevenueCat is still on a different user (e.g. the previous account)', async () => {
    const m = load()
    m.configureStore()
    P.getOfferings.mockResolvedValue(offering)
    await m.storeLogIn('u1')
    P.getAppUserID.mockResolvedValueOnce('u-previous')
    expect(await m.purchaseFullAccess('u1', '12m')).toEqual({ status: 'error', message: NETWORK_ERROR })
    expect(P.purchasePackage).not.toHaveBeenCalled()
  })

  it('never restores under another RevenueCat user', async () => {
    const m = load()
    m.configureStore()
    P.logIn.mockRejectedValueOnce(new Error('offline'))
    expect(await m.restoreFullAccess('u1')).toEqual({ status: 'error', message: NETWORK_ERROR })
    P.getAppUserID.mockResolvedValueOnce('$RCAnonymousID:other')
    expect(await m.restoreFullAccess('u1')).toEqual({ status: 'error', message: NETWORK_ERROR })
    expect(P.restorePurchases).not.toHaveBeenCalled()
  })

  it('restores an earlier purchase', async () => {
    const m = load()
    m.configureStore()
    P.restorePurchases.mockResolvedValueOnce(premiumInfo())
    expect(await m.restoreFullAccess('u1')).toEqual({ status: 'success' })
    P.restorePurchases.mockResolvedValueOnce(freeInfo())
    expect(await m.restoreFullAccess('u1')).toEqual({ status: 'nothing_to_restore' })
  })
})
