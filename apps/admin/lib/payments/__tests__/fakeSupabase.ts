import { vi } from 'vitest'

// An in-memory stand-in for the service-role Supabase client, covering just the
// calls the payment routes make. Shared by the payment route tests.
export type FakeRow = Record<string, unknown>

export function addMonths(fromMs: number, months: number): number {
  const d = new Date(fromMs)
  d.setUTCMonth(d.getUTCMonth() + months)
  return d.getTime()
}

export function fakeSupabase() {
  const entitlements = new Map<string, FakeRow>()
  const events = new Map<string, FakeRow>()
  const roles = new Map<string, string>()
  const users = new Set<string>()
  const fail = { insertEvent: false, rpc: false, select: false, getUserById: false, markProcessed: false }
  const tokens = new Map<string, string>()

  const purchases = new Map<string, FakeRow>()

  // The rules live in SQL (081, tested by supabase/tests/081_plan_access.test.sql); this is
  // a simplified copy, enough to see that the routes call it with the right purchase.
  const refresh = (uid: string): string | null => {
    const e = entitlements.get(uid)
    if (!e || (e.premium && !e.expires_at)) return null
    const mine = [...purchases.values()].filter(p => p.user_id === uid && !p.voided)
      .sort((x, y) => Number(x.starts) - Number(y.starts))
    let end = 0
    for (const p of mine) {
      const from = Math.max(end, Number(p.starts))
      end = p.expires ? Math.max(end, Math.min(Number(p.expires), Number(p.ended ?? Infinity))) : addMonths(from, Number(p.months))
    }
    const active = end > Date.now()
    entitlements.set(uid, {
      ...e, premium: active, expires_at: end ? new Date(end).toISOString() : null,
      source: !end ? e.source : mine.some(p => p.provider !== 'play') ? 'web' : 'play',
      revoked_at: active ? null : e.revoked_at ?? new Date().toISOString(),
    })
    return end ? new Date(end).toISOString() : null
  }
  const row = (uid: string, source: string) => {
    if (!entitlements.has(uid)) entitlements.set(uid, { user_id: uid, premium: false, source, revoked_at: null, expires_at: null })
  }

  const rpc = vi.fn(async (fn: string, a: Record<string, unknown>) => {
    if (fail.rpc) return { data: null, error: { message: 'db down' } }
    if (fn === 'transfer_play_purchases') {
      const moved = [...purchases.values()].filter(p => (a.p_from as string[]).includes(p.user_id as string) && p.provider === 'play' && !p.voided)
      if (a.p_to) row(a.p_to as string, 'play')
      for (const p of moved) { if (a.p_to) p.user_id = a.p_to; else p.voided = true }
      for (const uid of [...(a.p_from as string[]), a.p_to as string]) if (uid) refresh(uid)
      return { data: moved.length, error: null }
    }
    const id = `${a.p_provider}:${a.p_ref}`
    if (fn === 'apply_purchase') {
      row(a.p_uid as string, a.p_provider === 'play' ? 'play' : 'web')
      if (!purchases.has(id)) {
        purchases.set(id, {
          user_id: a.p_uid, provider: a.p_provider, plan: a.p_plan, months: a.p_months,
          starts: a.p_starts_at ? Date.parse(a.p_starts_at as string) : Date.now(),
          expires: a.p_expires_at ? Date.parse(a.p_expires_at as string) : null,
        })
      }
      return { data: refresh(purchases.get(id)!.user_id as string), error: null }
    }
    if (fn === 'end_purchase') {
      if (!purchases.has(id)) {
        row(a.p_uid as string, 'play')
        purchases.set(id, { user_id: a.p_uid, provider: a.p_provider, voided: true })
      }
      const p = purchases.get(id)!
      if (a.p_refund) p.voided = true
      else p.ended = a.p_at ? Date.parse(a.p_at as string) : Date.now()
      return { data: refresh(p.user_id as string), error: null }
    }
    throw new Error(`unexpected rpc ${fn}`)
  })

  const client = {
    rpc,
    auth: {
      getUser: vi.fn(async (token: string) => {
        const id = tokens.get(token)
        return id ? { data: { user: { id } }, error: null } : { data: { user: null }, error: { message: 'invalid JWT' } }
      }),
      admin: {
        getUserById: vi.fn(async (id: string) => {
          if (fail.getUserById) return { data: { user: null }, error: { status: 500, message: 'auth down' } }
          return users.has(id)
            ? { data: { user: { id } }, error: null }
            : { data: { user: null }, error: { status: 404, message: 'User not found' } }
        }),
      },
    },
    from: vi.fn((table: string) => ({
      insert: vi.fn(async (row: FakeRow) => {
        if (table !== 'payment_events') throw new Error(`unexpected insert into ${table}`)
        if (fail.insertEvent) return { error: { code: 'XX000', message: 'db down' } }
        if (events.has(row.id as string)) return { error: { code: '23505', message: 'duplicate key' } }
        events.set(row.id as string, { processed_at: null, ...row })
        return { error: null }
      }),
      select: vi.fn(() => ({
        eq: vi.fn((_col: string, val: string) => ({
          neq: vi.fn(async (_c: string, provider: string) => ({
            count: [...events.values()].filter(e => e.user_id === val && e.provider !== provider).length, error: null,
          })),
          maybeSingle: vi.fn(async () => {
            if (fail.select) return { data: null, error: { message: 'db down' } }
            if (table === 'profiles') return { data: roles.has(val) ? { role: roles.get(val) } : null, error: null }
            const rows = table === 'entitlements' ? entitlements : events
            return { data: rows.get(val) ?? null, error: null }
          }),
        })),
      })),
      // The mock checkout's reset removes the caller's own test purchases.
      delete: vi.fn(() => ({
        eq: vi.fn((_col: string, uid: string) => ({
          eq: vi.fn(async (_c: string, provider: string) => {
            if (table !== 'entitlement_purchases') throw new Error(`unexpected delete from ${table}`)
            for (const [id, p] of purchases) if (p.user_id === uid && p.provider === provider) purchases.delete(id)
            return { error: null }
          }),
        })),
      })),
      update: vi.fn((patch: FakeRow) => ({
        eq: vi.fn((_col: string, val: string) => {
          if (table === 'entitlements') {
            return { eq: vi.fn(async (_c: string, source: string) => {
              const e = entitlements.get(val)
              if (e?.source === source) entitlements.set(val, { ...e, ...patch })
              return { error: null }
            }) }
          }
          if (fail.markProcessed) return Promise.resolve({ error: { message: 'db down' } })
          events.set(val, { ...events.get(val), ...patch })
          return Promise.resolve({ error: null })
        }),
      })),
    })),
  }

  return { client, entitlements, events, purchases, users, roles, fail, tokens }
}
