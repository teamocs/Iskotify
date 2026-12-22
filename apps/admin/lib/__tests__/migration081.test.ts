import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'

// Guards who may touch the paid-access data in 081. How the rules behave is tested on a
// real Postgres by supabase/tests/081_plan_access.test.sql.
const file = path.resolve(__dirname, '../../../../supabase/migrations/081_plan_expiry.sql')
const code = fs.readFileSync(file, 'utf8').replace(/--[^\n]*/g, '')

describe('migration 081: prepaid plans', () => {
  it('adds a nullable end date: grants made before it have none', () => {
    expect(code).toMatch(/ADD COLUMN IF NOT EXISTS expires_at timestamptz;/)
    expect(code).not.toMatch(/UPDATE public\.entitlements SET\s+expires_at/i)
  })

  it('gives students no way in to the purchases, and no way to write their own end date', () => {
    expect(code).toMatch(/ALTER TABLE public\.entitlement_purchases ENABLE ROW LEVEL SECURITY;/)
    expect(code).toMatch(/REVOKE ALL ON public\.entitlement_purchases FROM PUBLIC, anon, authenticated;/)
    expect(code).not.toMatch(/CREATE POLICY/i)
    expect(code).not.toMatch(/GRANT[^;]*TO[^;]*(anon|authenticated)/i)
    expect(code).not.toMatch(/SECURITY DEFINER/i)
  })

  it('every function is for the server only, with a fixed search_path', () => {
    const fns = [...code.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)/g)].map(m => m[1])
    expect(fns.sort()).toEqual(['apply_play_event', 'apply_purchase', 'end_purchase', 'grant_entitlement', 'refresh_entitlement', 'transfer_play_purchases'])
    expect(code.match(/SET search_path = ''/g)).toHaveLength(fns.length)
    for (const fn of fns) {
      expect(code, fn).toMatch(new RegExp(`REVOKE ALL ON FUNCTION public\\.${fn}\\([^)]*\\) FROM PUBLIC, anon, authenticated;`))
      expect(code, fn).toMatch(new RegExp(`GRANT EXECUTE ON FUNCTION public\\.${fn}\\([^)]*\\) TO service_role;`))
    }
  })
})
