import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { addMonths, fakeSupabase } from '@/lib/payments/__tests__/fakeSupabase'

vi.mock('@/lib/redis/rateLimiter', () => ({ checkAndIncrementRate: async () => ({ allowed: true, remaining: 5 }) }))
const createServerClient = vi.fn()
vi.mock('@iskotify/utils', () => ({ createServerClient: () => createServerClient() }))

import { POST } from '../route'

const UID = '11111111-1111-4111-8111-111111111111'
const REF = 'ISK-MOCK-abc123-0011223344ff'
let db: ReturnType<typeof fakeSupabase>

const call = (body: unknown, token = 'good-token') =>
  POST({ headers: new Headers(token ? { authorization: `Bearer ${token}` } : {}), json: async () => body } as never)

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  db = fakeSupabase()
  db.tokens.set('good-token', UID)
  db.roles.set(UID, 'admin')
  createServerClient.mockReturnValue(db.client)
  vi.stubEnv('PAYMENTS_ENABLED', '')
})
afterEach(() => vi.unstubAllEnvs())

describe('POST /api/payments/mock', () => {
  it('404 for a student, and once real payments are on', async () => {
    db.roles.set(UID, 'student')
    expect((await call({ action: 'pay', reference: REF, plan: '12m' })).status).toBe(404)
    db.roles.set(UID, 'admin')
    vi.stubEnv('PAYMENTS_ENABLED', 'true')
    expect((await call({ action: 'pay', reference: REF, plan: '12m' })).status).toBe(404)
    expect(db.entitlements.size).toBe(0)
    expect(db.events.size).toBe(0)
  })

  it('401 without a valid token; 400 for anything malformed', async () => {
    expect((await call({ action: 'pay', reference: REF, plan: '12m' }, '')).status).toBe(401)
    expect((await call({ action: 'pay', reference: REF, plan: '12m' }, 'bad')).status).toBe(401)
    for (const body of [
      null, {}, { action: 'pay' }, { action: 'pay', reference: 'ISK-real', plan: '12m' }, { action: 'grant' },
      { action: 'pay', reference: REF }, { action: 'pay', reference: REF, plan: '1m' },
    ]) {
      expect((await call(body)).status).toBe(400)
    }
  })

  it('pay grants the caller the plan once, recorded as a mock event', async () => {
    expect(await (await call({ action: 'pay', reference: REF, plan: '4m', user_id: 'evil', months: 99 })).json()).toEqual({ granted: true })
    expect(db.entitlements.get(UID)).toMatchObject({ premium: true, source: 'web' })
    expect(db.events.get(`mock_${REF}`)).toMatchObject({ provider: 'mock', user_id: UID, amount_centavos: 45000, payload: { plan_id: '4m' } })
    expect(db.client.rpc).toHaveBeenCalledWith('apply_purchase', expect.objectContaining({ p_uid: UID, p_provider: 'mock', p_ref: REF, p_plan: '4m', p_months: 4 }))
    expect(db.events.get(`mock_${REF}`)!.processed_at).toBeTruthy()
    expect(await (await call({ action: 'pay', reference: REF, plan: '12m' })).json()).toMatchObject({ granted: false })
  })

  it('paying again while active adds the months', async () => {
    await call({ action: 'pay', reference: REF, plan: '4m' })
    const first = Date.parse(db.entitlements.get(UID)!.expires_at as string)
    await call({ action: 'pay', reference: `${REF}-2`, plan: '8m' })
    expect(Date.parse(db.entitlements.get(UID)!.expires_at as string)).toBe(addMonths(first, 8))
  })

  it('a failed grant answers 500 and the same reference can be retried', async () => {
    db.fail.rpc = true
    expect((await call({ action: 'pay', reference: REF, plan: '12m' })).status).toBe(500)
    db.fail.rpc = false
    expect(await (await call({ action: 'pay', reference: REF, plan: '12m' })).json()).toEqual({ granted: true })
  })

  it('reset undoes a test grant, and a replayed reference does not bring it back', async () => {
    await call({ action: 'pay', reference: REF, plan: '12m' })
    expect((await call({ action: 'reset' })).status).toBe(200)
    expect(db.entitlements.get(UID)).toMatchObject({ premium: false, expires_at: null })
    expect(db.purchases.size).toBe(0)
    await call({ action: 'pay', reference: REF, plan: '12m' })
    expect(db.entitlements.get(UID)).toMatchObject({ premium: false })
  })

  it('reset never touches a real purchase or another kind of grant', async () => {
    db.entitlements.set(UID, { user_id: UID, premium: true, source: 'admin' })
    expect((await call({ action: 'pay', reference: REF, plan: '12m' })).status).toBe(409)
    await call({ action: 'reset' })
    expect(db.entitlements.get(UID)).toMatchObject({ premium: true, source: 'admin' })
    db.entitlements.set(UID, { user_id: UID, premium: true, source: 'web', expires_at: null })
    expect((await call({ action: 'pay', reference: REF, plan: '12m' })).status).toBe(409)
    db.events.set('evt', { id: 'evt', provider: 'paymongo', user_id: UID })
    expect((await call({ action: 'reset' })).status).toBe(409)
    expect(db.entitlements.get(UID)).toMatchObject({ premium: true })
  })
})
