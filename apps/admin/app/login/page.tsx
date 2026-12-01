'use client'

import { useState } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { useRouter } from 'next/navigation'
import Image from 'next/image'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
      )
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setError('Invalid email or password')
        return
      }
      router.push('/admin/listings')
    } catch {
      setError('Couldn’t reach the sign-in service. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="admin-type min-h-screen flex items-center justify-center bg-surface-2">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Image src="/logo.svg" alt="Iskotify" width={40} height={40} className="mx-auto mb-3" />
          <h1 className="font-heading font-bold text-2xl text-ink tracking-tight">Admin Console</h1>
          <p className="text-sm text-ink-muted mt-1">Sign in to manage listings</p>
        </div>
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-[22px] shadow-[0_8px_32px_rgba(0,0,0,0.06)] p-8 space-y-4"
        >
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-ink-muted mb-1.5 uppercase tracking-wide">Email</label>
            <input id="login-email"
              autoComplete="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-[10px] border border-black/[0.08] text-sm text-ink bg-surface-3 focus:outline-none focus:ring-2 focus:ring-maroon/30 focus:border-maroon"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-ink-muted mb-1.5 uppercase tracking-wide">Password</label>
            <input id="login-password"
              autoComplete="current-password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-[10px] border border-black/[0.08] text-sm text-ink bg-surface-3 focus:outline-none focus:ring-2 focus:ring-maroon/30 focus:border-maroon"
              placeholder="••••••••"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger bg-danger-soft rounded-[10px] px-3 py-2">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-maroon text-white rounded-[980px] py-2.5 text-sm font-medium font-body hover:bg-maroon-light transition-colors disabled:opacity-50"
          >
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  )
}
