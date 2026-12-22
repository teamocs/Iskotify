/**
 * P3 Full Access: reading the server entitlement row and asking the admin host
 * for a PayMongo checkout (web purchase path).
 */
import { fetchEntitlement, requestCheckout, CHECKOUT_URL } from '../entitlements'

const mockQuery: { data: unknown; error: unknown; table: string | null; filter: [string, unknown] | null; cols?: string } = {
  data: null, error: null, table: null, filter: null,
}
const mockSession: { token: string | null } = { token: 'tok' }

const SERVER_NOW = Date.parse('2027-01-10T00:00:00Z')
const mockRpc = jest.fn(async (..._a: unknown[]): Promise<{ data: unknown; error: unknown }> => ({ data: SERVER_NOW, error: null }))

jest.mock('../supabase', () => ({
  supabase: {
    rpc: (...a: unknown[]) => mockRpc(...a),
    auth: {
      getSession: jest.fn(async () => ({ data: { session: mockSession.token ? { access_token: mockSession.token } : null } })),
    },
    from: jest.fn((table: string) => {
      mockQuery.table = table
      return {
        select: (cols: string) => ({ __cols: (mockQuery.cols = cols),
          eq: (col: string, val: unknown) => {
            mockQuery.filter = [col, val]
            return { maybeSingle: async () => ({ data: mockQuery.data, error: mockQuery.error }) }
          },
        }),
      }
    }),
  },
}))

const fetchMock = jest.fn()
beforeEach(() => {
  Object.assign(mockQuery, { data: null, error: null, table: null, filter: null })
  mockSession.token = 'tok'
  fetchMock.mockReset()
  mockRpc.mockClear()
  ;(global as unknown as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch
  jest.spyOn(console, 'warn').mockImplementation(() => {})
})

const isPremium = async () => (await fetchEntitlement('u1'))?.premium

describe('fetchEntitlement', () => {
  it("reads only the student's own row", async () => {
    mockQuery.data = { premium: true, revoked_at: null }
    expect(await fetchEntitlement('u1')).toMatchObject({ premium: true, expiresAt: null })
    expect(mockQuery.cols).toContain('expires_at')
    expect(mockQuery.table).toBe('entitlements')
    expect(mockQuery.filter).toEqual(['user_id', 'u1'])
  })

  it('is false with no row, with premium off, or when revoked', async () => {
    expect(await isPremium()).toBe(false)
    mockQuery.data = { premium: false, revoked_at: null }
    expect(await isPremium()).toBe(false)
    mockQuery.data = { premium: true, revoked_at: '2026-10-01T00:00:00Z' }
    expect(await isPremium()).toBe(false)
  })

  it('is null (unknown) when the row cannot be read, so the cache stands', async () => {
    mockQuery.error = { message: 'offline' }
    expect(await fetchEntitlement('u1')).toBeNull()
  })

  it("judges the end date by the server's clock, not this device's", async () => {
    mockQuery.data = { premium: true, revoked_at: null, expires_at: '2027-02-01T00:00:00Z' }
    jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2030-01-01T00:00:00Z')) // a wrong clock
    try {
      expect(await fetchEntitlement('u1')).toEqual({ premium: true, expiresAt: Date.parse('2027-02-01T00:00:00Z'), now: SERVER_NOW })
      jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2020-01-01T00:00:00Z'))
      mockQuery.data = { premium: true, revoked_at: null, expires_at: '2027-01-09T00:00:00Z' }
      expect(await fetchEntitlement('u1')).toEqual({ premium: false, expiresAt: Date.parse('2027-01-09T00:00:00Z'), now: SERVER_NOW })
    } finally { jest.restoreAllMocks() }
  })

  it('does not ask for the server time when there is no end date', async () => {
    mockQuery.data = { premium: true, revoked_at: null, expires_at: null }
    await fetchEntitlement('u1')
    expect(mockRpc).not.toHaveBeenCalled()
  })

  it('access taken back before its end date shows no end date', async () => {
    mockQuery.data = { premium: false, revoked_at: '2027-01-05T00:00:00Z', expires_at: '2027-05-01T00:00:00Z' }
    expect(await fetchEntitlement('u1')).toMatchObject({ premium: false, expiresAt: null })
  })
})

describe('requestCheckout', () => {
  const json = (status: number, body: unknown) => ({ ok: status >= 200 && status < 300, status, json: async () => body })

  it('posts with the access token and returns the checkout link', async () => {
    fetchMock.mockResolvedValue(json(200, { checkoutUrl: 'https://checkout.paymongo.com/cs_1' }))
    expect(await requestCheckout('8m')).toEqual({ ok: true, checkoutUrl: 'https://checkout.paymongo.com/cs_1' })
    expect(fetchMock).toHaveBeenCalledWith(CHECKOUT_URL, expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer tok', 'Content-Type': 'application/json' }),
    }))
    // Only the plan id: the server decides the price and the length.
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ plan: '8m' })
    expect(CHECKOUT_URL).toMatch(/\/api\/payments\/checkout$/)
  })

  it('needs a signed-in account', async () => {
    mockSession.token = null
    expect(await requestCheckout('8m')).toEqual({ ok: false, reason: 'signed_out' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('maps the agreed server answers', async () => {
    fetchMock.mockResolvedValueOnce(json(409, { error: 'already_premium' }))
    expect(await requestCheckout('8m')).toEqual({ ok: false, reason: 'already_premium' })
    fetchMock.mockResolvedValueOnce(json(503, { error: 'payments_disabled' }))
    expect(await requestCheckout('8m')).toEqual({ ok: false, reason: 'payments_disabled' })
    fetchMock.mockResolvedValueOnce(json(401, { error: 'unauthorized' }))
    expect(await requestCheckout('8m')).toEqual({ ok: false, reason: 'signed_out' })
    fetchMock.mockResolvedValueOnce(json(500, {}))
    expect(await requestCheckout('8m')).toEqual({ ok: false, reason: 'error' })
  })

  it('refuses a checkout link that is not https', async () => {
    fetchMock.mockResolvedValue(json(200, { checkoutUrl: 'javascript:alert(1)' }))
    expect(await requestCheckout('8m')).toEqual({ ok: false, reason: 'error' })
  })

  it('reports a network failure', async () => {
    fetchMock.mockRejectedValue(new Error('offline'))
    expect(await requestCheckout('8m')).toEqual({ ok: false, reason: 'network' })
  })
})
