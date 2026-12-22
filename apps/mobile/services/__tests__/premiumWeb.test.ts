/** P3 Full Access, web: PayMongo checkout through the admin host (services/premium.ts). */
import { startCheckout, purchaseFullAccess, getPlanPrices, INITIAL_PRICES } from '../premium'

const mockRequest = jest.fn()
jest.mock('../entitlements', () => ({ requestCheckout: (plan: string) => mockRequest(plan) }))

const assign = jest.fn()
beforeEach(() => {
  mockRequest.mockReset()
  assign.mockReset()
  ;(global as unknown as { window: unknown }).window = { location: { assign } }
})
afterAll(() => { delete (global as unknown as { window?: unknown }).window })

it('sends the browser to the PayMongo checkout page', async () => {
  mockRequest.mockResolvedValue({ ok: true, checkoutUrl: 'https://checkout.paymongo.com/cs_1' })
  expect(await startCheckout('12m')).toEqual({ status: 'redirecting' })
  expect(mockRequest).toHaveBeenCalledWith('12m')
  expect(assign).toHaveBeenCalledWith('https://checkout.paymongo.com/cs_1')
})

it('maps the server answers to what the screen shows', async () => {
  mockRequest.mockResolvedValueOnce({ ok: false, reason: 'already_premium' })
  expect(await startCheckout('12m')).toEqual({ status: 'already_premium' })
  mockRequest.mockResolvedValueOnce({ ok: false, reason: 'signed_out' })
  expect(await startCheckout('12m')).toEqual({ status: 'signed_out' })
  mockRequest.mockResolvedValueOnce({ ok: false, reason: 'payments_disabled' })
  expect((await startCheckout('12m')).status).toBe('error')
  expect(assign).not.toHaveBeenCalled()
})

it('needs an account before asking the server', async () => {
  expect(await purchaseFullAccess('', '12m')).toEqual({ status: 'signed_out' })
  expect(mockRequest).not.toHaveBeenCalled()
})

it('shows the catalogue prices, with the price per month', async () => {
  const prices = await getPlanPrices()
  expect(prices).toEqual({
    '4m': { price: '₱450', perMonth: '₱112.50' },
    '8m': { price: '₱699', perMonth: '₱87.38' },
    '12m': { price: '₱998', perMonth: '₱83.17' },
  })
  expect(INITIAL_PRICES).toEqual(prices) // nothing to wait for on web
})
