// P3: the /upgrade screen (Iskotify Full Access). Store + server calls are mocked;
// their own behaviour is covered in services/__tests__/premium*.test.ts.
import React from 'react'
import { render, screen, fireEvent, act } from '@testing-library/react-native'
import * as fs from 'fs'
import * as path from 'path'
import UpgradeScreen from '../upgrade'
import { countPrimaryActions } from '../../test-utils/primaryActions'

let mockParams: { status?: string; from?: string; until?: string } = {}
const mockPush = jest.fn()
const mockReplace = jest.fn()
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a), replace: (...a: unknown[]) => mockReplace(...a), back: jest.fn(), canGoBack: () => false },
  useLocalSearchParams: () => mockParams,
  Redirect: ({ href }: { href: string }) => {
    const { Text } = require('react-native')
    return <Text testID="redirect">{href}</Text>
  },
}))
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))

const mockPremium = { enabled: true, isPremium: false, unlimited: false, loading: false, expiresAt: null as number | null, refresh: jest.fn(async () => false) }
jest.mock('../../hooks/usePremium', () => ({ usePremium: () => mockPremium }))

type Prices = Record<string, { price: string; perMonth: string | null }>
// Not the web prices, so a web price on Android would show up.
const PLAY_PRICES: Prices = {
  '4m': { price: '₱459.00', perMonth: '₱114.75' }, '8m': { price: '₱709.00', perMonth: '₱88.63' }, '12m': { price: '₱1,009.00', perMonth: '₱84.08' },
}
const WEB_PRICES: Prices = {
  '4m': { price: '₱450', perMonth: '₱112.50' }, '8m': { price: '₱699', perMonth: '₱87.38' }, '12m': { price: '₱998', perMonth: '₱83.17' },
}
const mockStore: { channel: 'play' | 'web'; prices: Prices; available: boolean } = { channel: 'play', prices: PLAY_PRICES, available: true }
jest.mock('../../services/premium', () => ({
  get PURCHASE_CHANNEL() { return mockStore.channel },
  storeAvailable: () => mockStore.available,
  get INITIAL_PRICES() { return mockStore.channel === 'web' ? mockStore.prices : {} },
  getPlanPrices: jest.fn(async () => mockStore.prices),
}))

const mockBuy = jest.fn()
const mockRestore = jest.fn()
const mockConfirm = jest.fn()
const mockPoll = jest.fn()
jest.mock('../../services/premiumState', () => ({
  buyFullAccess: (...a: unknown[]) => mockBuy(...a),
  restoreFullAccessForUser: () => mockRestore(),
  confirmPurchase: (...a: unknown[]) => mockConfirm(...a),
  pollPremium: (...a: unknown[]) => mockPoll(...a),
}))

const mockSession: { signedIn: boolean } = { signedIn: true }
jest.mock('../../services/supabase', () => ({
  supabase: { auth: { getSession: jest.fn(async () => ({ data: { session: mockSession.signedIn ? { user: { id: 'u1' } } : null } })) } },
}))

const mockCapture = jest.fn()
jest.mock('../../lib/analytics', () => ({ capture: (...a: unknown[]) => mockCapture(...a) }))

beforeEach(() => {
  mockParams = {}
  mockPush.mockReset()
  mockReplace.mockReset()
  Object.assign(mockPremium, { enabled: true, isPremium: false, unlimited: false, loading: false, expiresAt: null })
  Object.assign(mockStore, { channel: 'play', prices: PLAY_PRICES, available: true })
  mockSession.signedIn = true
  mockBuy.mockReset().mockResolvedValue({ status: 'success' })
  mockRestore.mockReset().mockResolvedValue({ status: 'nothing_to_restore' })
  mockConfirm.mockReset().mockResolvedValue('confirmed')
  mockPoll.mockReset().mockResolvedValue(true)
  mockCapture.mockReset()
})

const allText = () => JSON.stringify(screen.toJSON())

it('flag off: there is no upgrade screen', () => {
  mockPremium.enabled = false
  render(<UpgradeScreen />)
  expect(screen.getByTestId('redirect')).toBeTruthy()
  expect(screen.queryByText(/Full Access/)).toBeNull()
})

describe('Android (Google Play)', () => {
  it('shows what is included, the Play prices, that it does not renew, the guardian line and the Terms', async () => {
    mockParams = { from: 'practice_cap' }
    render(<UpgradeScreen />)
    expect(screen.getByRole('header', { name: 'Iskotify Full Access' })).toBeTruthy()
    expect(await screen.findByText('₱1,009.00 for 12 months')).toBeTruthy()
    expect(screen.getByText(/Unlimited practice questions/)).toBeTruthy()
    expect(screen.getByText(/Unlimited full mock exams/)).toBeTruthy()
    // Per-option explanations are free for everyone, never sold as Full Access.
    expect(allText()).not.toMatch(/wrong choice is wrong|every answer choice/i)
    expect(screen.getByText(/doesn't renew by itself/i)).toBeTruthy()
    expect(screen.getByText('Under 18? Ask your parent or guardian before you buy.')).toBeTruthy()
    expect(screen.getByRole('link', { name: /terms/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Buy through Google Play' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Restore purchases' })).toBeTruthy()
    expect(mockCapture).toHaveBeenCalledWith('paywall_viewed', expect.objectContaining({ source: 'practice_cap', channel: 'play' }))
  })

  it('says the free tools stay free, with the whole list one tap away', async () => {
    render(<UpgradeScreen />)
    const toggle = await screen.findByRole('button', { name: 'Your free tools stay free' })
    expect(screen.queryByText(/every explanation/i)).toBeNull()
    fireEvent.press(toggle)
    const list = screen.getByText(/every explanation/i)
    for (const tool of [/diagnostic/, /flashcards/, /Study Sprint/, /notes/, /scholarships/, /estimator/, /one full mock per exam/, /practice questions a day/]) {
      expect(list).toHaveTextContent(tool)
    }
  })

  it('puts the plans first, straight under the title', async () => {
    render(<UpgradeScreen />)
    await screen.findByText('₱1,009.00 for 12 months')
    expect(screen.getByText('Unlimited practice and full mocks. Pay once. No ads.')).toBeTruthy()
    const text = allText()
    expect(text.indexOf('Choose a plan')).toBeLessThan(text.indexOf('What you get'))
    expect(text.indexOf('What you get')).toBeLessThan(text.indexOf('Your free tools stay free'))
  })

  it('never mentions a web purchase or the website price', async () => {
    render(<UpgradeScreen />)
    expect(allText()).not.toMatch(/₱/) // before Google Play answers: no price at all
    await screen.findByText('₱1,009.00 for 12 months')
    expect(allText()).not.toMatch(/web|website|GCash|Maya|PayMongo|iskotify\.ph|₱450|₱699|₱998/i)
  })

  it('buys, waits for the server to confirm, then shows Full Access', async () => {
    render(<UpgradeScreen />)
    const btn = await screen.findByRole('button', { name: 'Buy through Google Play' })
    await act(async () => { fireEvent.press(btn) })
    expect(mockBuy).toHaveBeenCalled()
    expect(mockConfirm).toHaveBeenCalled()
    expect(await screen.findByText('You have Full Access')).toBeTruthy()
    expect(mockCapture).toHaveBeenCalledWith('purchase_started', expect.objectContaining({ channel: 'play' }))
    expect(mockCapture).toHaveBeenCalledWith('purchase_completed', expect.objectContaining({ channel: 'play' }))
  })

  it('a cancelled purchase says nothing and leaves the button ready', async () => {
    mockBuy.mockResolvedValue({ status: 'cancelled' })
    render(<UpgradeScreen />)
    const btn = await screen.findByRole('button', { name: 'Buy through Google Play' })
    await act(async () => { fireEvent.press(btn) })
    expect(mockConfirm).not.toHaveBeenCalled()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: 'Buy through Google Play' })).toBeTruthy()
  })

  it('shows an error with a retry', async () => {
    mockBuy.mockResolvedValueOnce({ status: 'error', message: "We couldn't finish the purchase. Please try again." })
    render(<UpgradeScreen />)
    const btn = await screen.findByRole('button', { name: 'Buy through Google Play' })
    await act(async () => { fireEvent.press(btn) })
    expect(screen.getByText("We couldn't finish the purchase. Please try again.")).toBeTruthy()
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Try again' })) })
    expect(mockBuy).toHaveBeenCalledTimes(2)
  })

  it('when the confirmation is slow, says it may take a minute and offers a refresh', async () => {
    mockConfirm.mockResolvedValue('pending')
    mockPoll.mockResolvedValue(true)
    render(<UpgradeScreen />)
    const btn = await screen.findByRole('button', { name: 'Buy through Google Play' })
    await act(async () => { fireEvent.press(btn) })
    expect(screen.getByText(/may take a minute/i)).toBeTruthy()
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Check again' })) })
    expect(mockPoll).toHaveBeenCalled()
    expect(await screen.findByText('You have Full Access')).toBeTruthy()
  })

  it('restores a purchase through the same confirmation', async () => {
    mockRestore.mockResolvedValue({ status: 'success' })
    render(<UpgradeScreen />)
    const btn = await screen.findByRole('button', { name: 'Restore purchases' })
    await act(async () => { fireEvent.press(btn) })
    expect(mockConfirm).toHaveBeenCalled()
    expect(await screen.findByText('You have Full Access')).toBeTruthy()
  })

  it('says so when there is nothing to restore', async () => {
    mockPoll.mockResolvedValue(false)
    render(<UpgradeScreen />)
    const btn = await screen.findByRole('button', { name: 'Restore purchases' })
    await act(async () => { fireEvent.press(btn) })
    expect(screen.getByText(/couldn't find a Full Access purchase/i)).toBeTruthy()
  })

  it('needs an account first, and sends the student to sign in', async () => {
    mockSession.signedIn = false
    render(<UpgradeScreen />)
    const signIn = await screen.findByRole('button', { name: 'Sign in to continue' })
    expect(screen.queryByRole('button', { name: 'Buy through Google Play' })).toBeNull()
    expect(screen.getByText(/works on every device/i)).toBeTruthy()
    fireEvent.press(signIn)
    expect(mockPush).toHaveBeenCalled()
  })

  it('already Full Access: says so and offers no purchase', async () => {
    Object.assign(mockPremium, { isPremium: true, unlimited: true })
    render(<UpgradeScreen />)
    expect(await screen.findByText('You have Full Access')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Buy through Google Play' })).toBeNull()
  })
})

describe('one purchase at a time', () => {
  const never = () => new Promise<never>(() => {})

  it('a double tap on Buy starts only one purchase', async () => {
    mockBuy.mockImplementation(never)
    render(<UpgradeScreen />)
    const btn = await screen.findByRole('button', { name: 'Buy through Google Play' })
    await act(async () => { fireEvent.press(btn); fireEvent.press(btn) })
    expect(mockBuy).toHaveBeenCalledTimes(1)
  })

  it('a double tap on Restore starts only one restore', async () => {
    mockRestore.mockImplementation(never)
    render(<UpgradeScreen />)
    const btn = await screen.findByRole('button', { name: 'Restore purchases' })
    await act(async () => { fireEvent.press(btn); fireEvent.press(btn) })
    expect(mockRestore).toHaveBeenCalledTimes(1)
  })

  it('Try again shows loading and a double tap retries once', async () => {
    mockBuy.mockResolvedValueOnce({ status: 'error', message: 'Nope.' }).mockImplementation(never)
    render(<UpgradeScreen />)
    const buyBtn = await screen.findByRole('button', { name: 'Buy through Google Play' })
    await act(async () => { fireEvent.press(buyBtn) })
    const retry = screen.getByRole('button', { name: 'Try again' })
    await act(async () => { fireEvent.press(retry); fireEvent.press(retry) })
    expect(mockBuy).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('button', { busy: true })).toBeTruthy()
  })
})

describe('leaving the screen', () => {
  it('stops waiting for the confirmation when the screen closes', async () => {
    let signal: AbortSignal | undefined
    mockConfirm.mockImplementation((opts?: { signal?: AbortSignal }) => { signal = opts?.signal; return new Promise(() => {}) })
    const { unmount } = render(<UpgradeScreen />)
    const buyBtn = await screen.findByRole('button', { name: 'Buy through Google Play' })
    await act(async () => { fireEvent.press(buyBtn) })
    expect(signal).toBeDefined()
    expect(signal!.aborted).toBe(false)
    unmount()
    expect(signal!.aborted).toBe(true)
  })

  it('stops polling for a web payment when the screen closes', async () => {
    Object.assign(mockStore, { channel: 'web', prices: WEB_PRICES })
    mockParams = { status: 'success' }
    let signal: AbortSignal | undefined
    mockPoll.mockImplementation((opts?: { signal?: AbortSignal }) => { signal = opts?.signal; return new Promise(() => {}) })
    const { unmount } = render(<UpgradeScreen />)
    await screen.findByText(/Confirming your purchase/)
    unmount()
    expect(signal?.aborted).toBe(true)
  })
})

describe('no store on this device (iOS, or a build without the store key)', () => {
  it('offers no purchase and says so neutrally, never pointing to the web', async () => {
    mockStore.available = false
    mockStore.prices = {}
    render(<UpgradeScreen />)
    expect(await screen.findByText('Not available on this device yet.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Buy through Google Play' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Restore purchases' })).toBeNull()
    expect(allText()).not.toMatch(/web|website|GCash|Maya|PayMongo|iskotify\.ph/i)
  })
})

describe('web (PayMongo)', () => {
  beforeEach(() => { Object.assign(mockStore, { channel: 'web', prices: WEB_PRICES }) })

  it('offers GCash, Maya or card, no restore', async () => {
    render(<UpgradeScreen />)
    expect(await screen.findByRole('button', { name: 'Pay with GCash, Maya or card' })).toBeTruthy()
    expect(screen.getByText('₱998 for 12 months')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Restore purchases' })).toBeNull()
  })

  it('back from PayMongo with success: confirms with the server, then shows Full Access', async () => {
    mockParams = { status: 'success' }
    render(<UpgradeScreen />)
    expect(await screen.findByText('You have Full Access')).toBeTruthy()
    expect(mockPoll).toHaveBeenCalled()
    expect(mockCapture).toHaveBeenCalledWith('purchase_completed', expect.objectContaining({ channel: 'web' }))
  })

  it('back from PayMongo cancelled: says nothing was charged and offers to try again', async () => {
    mockParams = { status: 'cancelled' }
    render(<UpgradeScreen />)
    expect(await screen.findByText(/cancelled/i)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Pay with GCash, Maya or card' })).toBeTruthy()
  })
})

// Store compliance: the price, the length, that nothing renews, the
// Terms and Restore stay on screen, and every state has one primary action.
describe('store-compliance copy and one primary action (iOS-language P4)', () => {
  it('Android: price, length, no-renewal line, Terms and Restore are visible', async () => {
    render(<UpgradeScreen />)
    expect(await screen.findByText('₱1,009.00 for 12 months')).toBeTruthy()
    expect(screen.getByText("You pay once for these months. It doesn't renew by itself.")).toBeTruthy()
    expect(screen.getByText('By buying you agree to the')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Terms of Service' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Restore purchases' })).toBeTruthy()
    expect(countPrimaryActions(screen.UNSAFE_root)).toBe(1)
  })

  it('the Terms link opens the in-app terms', async () => {
    render(<UpgradeScreen />)
    fireEvent.press(await screen.findByRole('link', { name: 'Terms of Service' }))
    expect(mockPush).toHaveBeenCalledWith('/terms')
  })

  it('web: the price, no-renewal wording and Terms are visible with one primary', async () => {
    Object.assign(mockStore, { channel: 'web', prices: WEB_PRICES })
    render(<UpgradeScreen />)
    await screen.findByRole('button', { name: 'Pay with GCash, Maya or card' })
    expect(screen.getByText('₱998 for 12 months')).toBeTruthy()
    expect(screen.getByText(/doesn't renew by itself/i)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Terms of Service' })).toBeTruthy()
    expect(countPrimaryActions(screen.UNSAFE_root)).toBe(1)
  })

  it('signed out: one primary (Sign in to continue)', async () => {
    mockSession.signedIn = false
    render(<UpgradeScreen />)
    await screen.findByRole('button', { name: 'Sign in to continue' })
    expect(countPrimaryActions(screen.UNSAFE_root)).toBe(1)
  })

  it('error: one primary (Try again)', async () => {
    mockBuy.mockResolvedValueOnce({ status: 'error', message: 'Nope.' })
    render(<UpgradeScreen />)
    const btn = await screen.findByRole('button', { name: 'Buy through Google Play' })
    await act(async () => { fireEvent.press(btn) })
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(countPrimaryActions(screen.UNSAFE_root)).toBe(1)
  })

  it('pending: one primary (Check again)', async () => {
    mockConfirm.mockResolvedValue('pending')
    render(<UpgradeScreen />)
    const btn = await screen.findByRole('button', { name: 'Buy through Google Play' })
    await act(async () => { fireEvent.press(btn) })
    expect(screen.getByRole('button', { name: 'Check again' })).toBeTruthy()
    expect(countPrimaryActions(screen.UNSAFE_root)).toBe(1)
  })

  it('owned: one primary (Start practising)', async () => {
    Object.assign(mockPremium, { isPremium: true, unlimited: true })
    render(<UpgradeScreen />)
    await screen.findByText('You have Full Access')
    expect(countPrimaryActions(screen.UNSAFE_root)).toBe(1)
  })

  it('no store on this device: no primary at all', async () => {
    mockStore.available = false
    render(<UpgradeScreen />)
    await screen.findByText('Not available on this device yet.')
    expect(countPrimaryActions(screen.UNSAFE_root)).toBe(0)
  })
})

describe('choosing a plan', () => {
  const radio = (name: RegExp) => screen.getByRole('radio', { name })
  const checked = () => screen.getAllByRole('radio').map(r => r.props['aria-checked'] ?? r.props.accessibilityState?.checked)

  it('offers three plans as one radio group, each with its price and price per month, 12 months selected', async () => {
    Object.assign(mockStore, { channel: 'web', prices: WEB_PRICES })
    render(<UpgradeScreen />)
    await screen.findByRole('button', { name: 'Pay with GCash, Maya or card' })
    expect(screen.getByLabelText('Choose a plan').props.accessibilityRole).toBe('radiogroup')
    expect(radio(/^4 months, ₱450, ₱112\.50 a month$/)).toBeTruthy()
    expect(radio(/^8 months, ₱699, ₱87\.38 a month$/)).toBeTruthy()
    expect(radio(/^12 months, ₱998, ₱83\.17 a month$/)).toBeTruthy()
    expect(checked()).toEqual([false, false, true])
  })

  it('buys the plan that is selected, and shows its price before paying', async () => {
    render(<UpgradeScreen />)
    await screen.findByText('₱1,009.00 for 12 months')
    fireEvent.press(radio(/^4 months/))
    expect(checked()).toEqual([true, false, false])
    expect(screen.getByText('₱459.00 for 4 months')).toBeTruthy()
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Buy through Google Play' })) })
    expect(mockBuy).toHaveBeenCalledWith('4m')
    expect(mockCapture).toHaveBeenCalledWith('purchase_started', expect.objectContaining({ plan: '4m' }))
  })

  it('without an answer from Google Play, says where the price will show', async () => {
    mockStore.prices = {}
    render(<UpgradeScreen />)
    await screen.findByRole('button', { name: 'Buy through Google Play' })
    expect(radio(/^12 months$/)).toBeTruthy()
    expect(screen.getByText('12 months. Google Play shows the price.')).toBeTruthy()
  })

  it('cannot be changed while a payment is starting', async () => {
    mockBuy.mockImplementation(() => new Promise(() => {}))
    render(<UpgradeScreen />)
    const btn = await screen.findByRole('button', { name: 'Buy through Google Play' })
    await act(async () => { fireEvent.press(btn) })
    fireEvent.press(radio(/^4 months/))
    expect(checked()).toEqual([false, false, true])
  })

  it('uses no pressure: no discount, countdown, "best value" or "behind" wording', async () => {
    render(<UpgradeScreen />)
    await screen.findByText('₱1,009.00 for 12 months')
    expect(allText()).not.toMatch(/save|discount|% off|best value|most popular|hurry|limited time|only today|left behind|falling behind/i)
  })
})

describe('access with an end date', () => {
  const END = Date.parse('2027-04-23T04:00:00Z')

  it('running: says until when, keeps practising first, and offers more time second', async () => {
    Object.assign(mockPremium, { isPremium: true, unlimited: true, expiresAt: END })
    render(<UpgradeScreen />)
    expect(await screen.findByText('You have Full Access until April 23, 2027')).toBeTruthy()
    expect(screen.getByRole('header', { name: 'Add more time' })).toBeTruthy()
    expect(screen.getByText('The months are added after April 23, 2027.')).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'Buy through Google Play' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Restore purchases' })).toBeNull()
    expect(countPrimaryActions(screen.UNSAFE_root)).toBe(1)
  })

  it('adding time waits for the new end date, not the access that was already there', async () => {
    Object.assign(mockPremium, { isPremium: true, unlimited: true, expiresAt: END })
    render(<UpgradeScreen />)
    const btn = await screen.findByRole('button', { name: 'Buy through Google Play' })
    await act(async () => { fireEvent.press(btn) })
    expect(mockConfirm).toHaveBeenCalledWith(expect.objectContaining({ beyond: END }))
  })

  it('back from a web payment that added time: waits for a date after the old one', async () => {
    Object.assign(mockStore, { channel: 'web', prices: WEB_PRICES })
    Object.assign(mockPremium, { isPremium: true, unlimited: true, expiresAt: END })
    mockParams = { status: 'success', until: String(END) }
    mockPoll.mockResolvedValue(false)
    render(<UpgradeScreen />)
    expect(await screen.findByText(/payment confirmation yet/)).toBeTruthy()
    expect(mockPoll).toHaveBeenCalledWith(expect.objectContaining({ beyond: END }))
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Check again' })) })
    expect(mockPoll).toHaveBeenLastCalledWith(expect.objectContaining({ beyond: END }))
    expect(countPrimaryActions(screen.UNSAFE_root)).toBe(1)
  })

  it('a meaningless "until" in the address is ignored', async () => {
    Object.assign(mockStore, { channel: 'web', prices: WEB_PRICES })
    mockParams = { status: 'success', until: 'soon' }
    render(<UpgradeScreen />)
    await screen.findByText('You have Full Access')
    expect(mockPoll).toHaveBeenCalledWith(expect.objectContaining({ beyond: null }))
  })

  it('ended: says when, and offers the plans again', async () => {
    Object.assign(mockPremium, { expiresAt: END })
    render(<UpgradeScreen />)
    expect(await screen.findByText(/Your Full Access ended on April 23, 2027\./)).toBeTruthy()
    expect(screen.queryByText(/You have Full Access/)).toBeNull()
    expect(await screen.findByRole('button', { name: 'Buy through Google Play' })).toBeTruthy()
    expect(screen.getAllByRole('radio')).toHaveLength(3)
    expect(countPrimaryActions(screen.UNSAFE_root)).toBe(1)
  })

  it('no end date: nothing to buy', async () => {
    Object.assign(mockPremium, { isPremium: true, unlimited: true, expiresAt: null })
    render(<UpgradeScreen />)
    await screen.findByText('You have Full Access')
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
  })
})

describe('upgrade design (iOS-language P4)', () => {
  const src = fs.readFileSync(path.join(__dirname, '../upgrade.tsx'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

  it('uses <Text role> only, the iOS radius scale and PressableScale', () => {
    expect(src).not.toMatch(/\btextStyle\(|\btypo\b|\btypography\./)
    expect(src).not.toMatch(/\bradius\.(?:md|lg|xl|xxl|pill)\b/)
    expect(src).not.toMatch(/import\s*\{[^}]*\b(?:Pressable|TouchableOpacity|TouchableHighlight|Modal)\b[^}]*\}\s*from\s*'react-native'/)
  })
})
