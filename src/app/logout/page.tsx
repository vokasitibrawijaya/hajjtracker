'use client'

import { useEffect } from 'react'

export default function LogoutPage() {
  useEffect(() => {
    document.cookie = 'hajj_auth=; path=/; max-age=0'
    window.location.href = '/login'
  }, [])

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-lg text-center">
        <p className="text-lg font-semibold" style={{ color: 'var(--on-surface)' }}>Keluar...</p>
        <p className="mt-3 text-sm text-slate-500">Silakan tunggu, Anda akan diarahkan ke halaman login.</p>
      </div>
    </div>
  )
}
