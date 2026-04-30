'use client'

import dynamic from 'next/dynamic'
import { Loader2 } from 'lucide-react'

const HARTrainer = dynamic(() => import('@/components/HARTrainer'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center py-20 gap-3" style={{ color: 'var(--text-secondary)' }}>
      <Loader2 size={20} className="animate-spin" style={{ color: 'var(--primary)' }} />
      <span className="text-sm">Memuat TensorFlow.js…</span>
    </div>
  ),
})

export default function HARClient() {
  return <HARTrainer />
}
