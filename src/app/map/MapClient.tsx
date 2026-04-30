'use client'

import dynamic from 'next/dynamic'
import { Loader2 } from 'lucide-react'

const FullMap = dynamic(() => import('@/components/FullMap'), {
  ssr: false,
  loading: () => (
    <div
      className="w-full h-full flex flex-col items-center justify-center gap-3"
      style={{ background: 'var(--surface-mid)', color: 'var(--outline)' }}
    >
      <Loader2 size={32} className="animate-spin" style={{ color: 'var(--primary)' }} />
      <span className="text-sm">Memuat peta…</span>
    </div>
  ),
})

export default function MapClient() {
  return <FullMap />
}
