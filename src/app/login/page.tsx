'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

const HARDCODED_USER = 'mokoraden'
const HARDCODED_PASS = 'caberg2010'

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (username === HARDCODED_USER && password === HARDCODED_PASS) {
      document.cookie = 'hajj_auth=1; path=/; max-age=86400'
      if (typeof window !== 'undefined') window.location.href = '/'
      return
    }
    setError('Username atau password salah. Coba lagi.')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-lg">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center text-3xl">🕋</div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--on-surface)' }}>Hajj Tracker Login</h1>
          <p className="mt-2 text-sm text-slate-500">Masuk menggunakan akun hardcoded untuk demo.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold mb-2" style={{ color: 'var(--on-surface)' }}>Username</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              placeholder="Masukkan username"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-2" style={{ color: 'var(--on-surface)' }}>Password</label>
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              autoComplete="current-password"
              className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              placeholder="Masukkan password"
            />
          </div>

          {error && (
            <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
          )}

          <button
            type="submit"
            className="w-full rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-primary-dark"
          >
            Masuk
          </button>
        </form>
      </div>
    </div>
  )
}
