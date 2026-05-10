import { createClient } from '@/utils/supabase/server'
import { cookies } from 'next/headers'
import Link from 'next/link'
import TrackerList from '@/components/TrackerList'

export default async function Page() {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)

  const { data: trackerData } = await supabase
    .from('hajjtracker')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(2000)

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* Top App Bar — glassmorphism */}
      <header
        className="sticky top-0 z-50 backdrop-blur-md border-b"
        style={{
          background: 'rgba(249,249,255,0.85)',
          borderColor: 'var(--surface-high)',
        }}
      >
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* Kaaba icon placeholder using Unicode */}
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-sm"
              style={{ background: 'var(--primary)', color: 'var(--on-primary)' }}
            >
              🕋
            </div>
            <div>
              <h1
                className="font-bold leading-tight"
                style={{ fontSize: '20px', color: 'var(--on-surface)', fontFamily: 'Manrope, sans-serif', letterSpacing: '-0.01em' }}
              >
                Hajj Tracker
              </h1>
              <p style={{ fontSize: '13px', color: 'var(--on-surface-muted)' }}>
                Dashboard Pemantauan Jamaah
              </p>
            </div>
          </div>

          {/* Status chips */}
          <div className="flex items-center gap-3">
            <Link
              href="/map"
              className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold transition-colors"
              style={{ background: 'var(--primary)', color: 'var(--on-primary)' }}
            >
              🗺️ Peta Jalur
            </Link>
            <Link
              href="/har"
              className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold transition-colors"
              style={{ background: 'var(--surface-mid)', color: 'var(--primary)', border: '1px solid var(--surface-high)' }}
            >
              🤖 HAR Training
            </Link>
            <Link
              href="/logout"
              className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold transition-colors"
              style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca' }}
            >
              🔓 Logout
            </Link>
            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold"
              style={{ background: 'var(--surface-mid)', color: 'var(--primary)' }}
            >
              <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--primary)' }} />
              Koneksi Stabil
            </div>
            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold"
              style={{ background: '#fef9e7', color: 'var(--on-gold)', border: '1px solid var(--gold-container)' }}
            >
              <span className="w-2 h-2 rounded-full" style={{ background: 'var(--gold)' }} />
              Live
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-6 py-10 relative z-10">
        {/* Hero text */}
        <div className="mb-8">
          <h2
            className="font-bold mb-2"
            style={{ fontSize: '34px', color: 'var(--on-surface)', fontFamily: 'Manrope, sans-serif', letterSpacing: '-0.02em', lineHeight: '44px' }}
          >
            Pemantauan Jamaah
          </h2>
          <p style={{ fontSize: '18px', color: 'var(--on-surface-muted)', lineHeight: '28px' }}>
            Pantau kondisi dan lokasi jamaah haji secara real-time.
          </p>
        </div>

        {/* Users card section */}
        <section
          className="card overflow-hidden"
          style={{ boxShadow: '0 4px 24px 0 rgba(6,95,70,0.08)' }}
        >
          <div
            className="px-6 py-4 flex items-center justify-between border-b"
            style={{ borderColor: 'var(--surface-high)', background: 'var(--surface-low)' }}
          >
            <h3
              className="font-semibold flex items-center gap-2"
              style={{ fontSize: '18px', color: 'var(--on-surface)' }}
            >
              <span className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: 'var(--primary)' }} />
              Pengguna Aktif
            </h3>
          </div>

          <TrackerList initialData={trackerData || []} />
        </section>
      </main>
    </div>
  )
}
