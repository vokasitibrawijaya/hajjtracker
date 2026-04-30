import Link from 'next/link'
import { ArrowLeft, Map } from 'lucide-react'
import MapClient from './MapClient'

export const metadata = {
  title: 'Peta Jalur — Hajj Tracker',
}

export default function MapPage() {
  return (
    <div
      className="flex flex-col"
      style={{ height: '100dvh', background: 'var(--bg)', fontFamily: 'Manrope, sans-serif' }}
    >
      {/* Top App Bar */}
      <header
        className="flex items-center gap-3 px-5 py-3 border-b flex-shrink-0 z-50"
        style={{
          background: 'rgba(249,249,255,0.95)',
          backdropFilter: 'blur(8px)',
          borderColor: 'var(--surface-high)',
        }}
      >
        <Link
          href="/"
          className="flex items-center justify-center w-9 h-9 rounded-xl transition-colors"
          style={{ background: 'var(--surface-mid)', color: 'var(--primary)' }}
        >
          <ArrowLeft size={17} />
        </Link>
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: 'var(--primary)', color: 'var(--on-primary)' }}
        >
          <Map size={16} />
        </div>
        <div>
          <h1 className="font-bold leading-tight" style={{ fontSize: 18, color: 'var(--on-surface)' }}>
            Peta Jalur Jamaah
          </h1>
          <p style={{ fontSize: 12, color: 'var(--on-surface-muted)' }}>
            Visualisasi GIS milestone & rute perjalanan
          </p>
        </div>
      </header>

      {/* Map fills remaining height */}
      <div className="flex-1 relative" style={{ minHeight: 0 }}>
        <MapClient />
      </div>
    </div>
  )
}
