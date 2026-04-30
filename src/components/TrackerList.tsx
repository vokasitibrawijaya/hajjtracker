'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/utils/supabase/client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MapPin, Battery, Thermometer, Activity, Search, ArrowRight, Wifi, WifiOff, Loader2 } from 'lucide-react'

// Consider online if last record arrived within 5 minutes
const ONLINE_THRESHOLD_MS = 5 * 60 * 1000

function isOnline(createdAt?: string): boolean {
  if (!createdAt) return false
  return Date.now() - new Date(createdAt).getTime() < ONLINE_THRESHOLD_MS
}

export default function TrackerList({ initialData }: { initialData: any[] }) {
  const [trackerData, setTrackerData] = useState(initialData)
  const [search, setSearch] = useState('')
  const [allUsersLoaded, setAllUsersLoaded] = useState(false)
  const supabase = createClient()
  const router = useRouter()

  // On mount: fetch ALL distinct usernames then get latest record per user
  useEffect(() => {
    async function loadAllUsers() {
      // Step 1: page through username column only to collect all distinct usernames
      const PAGE = 2000
      let page = 0
      const seenUsernames = new Set<string>()
      while (true) {
        const { data, error } = await supabase
          .from('hajjtracker')
          .select('username')
          .not('username', 'is', null)
          .range(page * PAGE, (page + 1) * PAGE - 1)
        if (error || !data || data.length === 0) break
        data.forEach((r) => r.username && seenUsernames.add(r.username))
        if (data.length < PAGE) break
        page++
      }

      // Step 2: for each username not already in state, fetch their latest record
      const existingUsernames = new Set(
        trackerData.filter((r) => r.username).map((r) => r.username as string)
      )
      const missing = [...seenUsernames].filter((u) => !existingUsernames.has(u))
      if (missing.length === 0) { setAllUsersLoaded(true); return }

      // Batch fetch latest record per missing user (parallel)
      const results = await Promise.all(
        missing.map((u) =>
          supabase
            .from('hajjtracker')
            .select('*')
            .eq('username', u)
            .order('created_at', { ascending: false })
            .limit(1)
            .single()
        )
      )
      const newRows = results.flatMap((r) => (r.data ? [r.data] : []))
      if (newRows.length > 0) {
        setTrackerData((prev) => [...prev, ...newRows])
      }
      setAllUsersLoaded(true)
    }
    loadAllUsers()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Polling: fetch latest record per known user every 10s (no WebSocket needed)
  useEffect(() => {
    async function pollLatest() {
      const knownUsers = Array.from(
        new Set(trackerData.filter((r) => r.username).map((r) => r.username as string))
      )
      if (knownUsers.length === 0) return
      const results = await Promise.all(
        knownUsers.map((u) =>
          supabase
            .from('hajjtracker')
            .select('*')
            .eq('username', u)
            .order('created_at', { ascending: false })
            .limit(1)
            .single()
        )
      )
      const fresh = results.flatMap((r) => (r.data ? [r.data] : []))
      if (fresh.length === 0) return
      setTrackerData((prev) => {
        const map = new Map<string, any>()
        // fresh rows take priority
        fresh.forEach((r) => r.username && map.set(r.username, r))
        // keep previous rows for users not in fresh
        prev.forEach((r) => r.username && !map.has(r.username) && map.set(r.username, r))
        return Array.from(map.values())
      })
    }
    const id = setInterval(pollLatest, 10_000)
    return () => clearInterval(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allUsersLoaded])

  const users = useMemo(() => {
    const map = new Map<string, any>()
    for (const row of trackerData) {
      if (row.username && !map.has(row.username)) map.set(row.username, row)
    }
    // Sort: online first, then offline sorted by most recent
    return Array.from(map.values()).sort((a, b) => {
      const aOnline = isOnline(a.created_at)
      const bOnline = isOnline(b.created_at)
      if (aOnline !== bOnline) return aOnline ? -1 : 1
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
  }, [trackerData])

  const filtered = useMemo(
    () => users.filter((u) => u.username?.toLowerCase().includes(search.toLowerCase())),
    [users, search]
  )

  const onlineCount = useMemo(() => filtered.filter((u) => isOnline(u.created_at)).length, [filtered])
  const offlineCount = filtered.length - onlineCount

  return (
    <div className="p-6">
      {/* Search */}
      <div className="relative mb-6 w-full max-w-sm">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--outline)' }} />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && search.trim()) router.push(`/user/${search.trim()}`)
          }}
          placeholder="Cari atau buka username… (Enter)"
          style={{
            width: '100%',
            background: 'var(--surface)',
            border: '1.5px solid var(--outline-soft)',
            borderRadius: 'var(--radius)',
            paddingLeft: '2.5rem',
            paddingRight: '1rem',
            paddingTop: '0.625rem',
            paddingBottom: '0.625rem',
            fontSize: '15px',
            color: 'var(--on-surface)',
            transition: 'border-color 0.15s',
          }}
          onFocus={(e) => (e.target.style.borderColor = 'var(--primary)')}
          onBlur={(e) => (e.target.style.borderColor = 'var(--outline-soft)')}
        />
      </div>

      {/* Summary bar */}
      {filtered.length > 0 && (
        <div className="flex items-center gap-3 mb-5 text-xs font-semibold">
          <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full" style={{ background: 'var(--surface-mid)', color: 'var(--primary)' }}>
            <Wifi size={11} /> {onlineCount} Online
          </span>
          {offlineCount > 0 && (
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full" style={{ background: '#fee2e2', color: '#dc2626' }}>
              <WifiOff size={11} /> {offlineCount} Offline
            </span>
          )}
          <span style={{ color: 'var(--outline)' }}>{filtered.length} total jamaah</span>
          {!allUsersLoaded && (
            <span className="flex items-center gap-1.5" style={{ color: 'var(--outline)' }}>
              <Loader2 size={11} className="animate-spin" /> Memuat semua pengguna…
            </span>
          )}
        </div>
      )}

      {/* Empty state */}
      {filtered.length === 0 ? (
        <div className="py-20 text-center" style={{ color: 'var(--outline)' }}>
          <div className="text-5xl mb-4">🕋</div>
          <p className="font-semibold text-lg" style={{ color: 'var(--on-surface-muted)' }}>
            {search ? `Pengguna "${search}" tidak ditemukan` : 'Menunggu data live…'}
          </p>
          <p className="text-sm mt-1" style={{ color: 'var(--outline)' }}>
            {search ? 'Coba nama pengguna lain' : 'Data akan muncul otomatis saat jamaah terhubung'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((user) => {
            const online = isOnline(user.created_at)
            return (
            <Link
              key={user.username}
              href={`/user/${user.username}`}
              className="group flex flex-col gap-4 p-5 transition-all duration-200"
              style={{
                background: 'var(--surface)',
                border: `1.5px solid ${online ? 'var(--surface-high)' : '#fecaca'}`,
                borderRadius: 'var(--radius-lg)',
                boxShadow: online
                  ? '0 2px 12px 0 rgba(6,95,70,0.06)'
                  : '0 2px 12px 0 rgba(220,38,38,0.06)',
                textDecoration: 'none',
                opacity: online ? 1 : 0.85,
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = online ? 'var(--primary)' : '#f87171'
                ;(e.currentTarget as HTMLElement).style.boxShadow = online
                  ? '0 8px 24px 0 rgba(6,95,70,0.13)'
                  : '0 8px 24px 0 rgba(220,38,38,0.13)'
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = online ? 'var(--surface-high)' : '#fecaca'
                ;(e.currentTarget as HTMLElement).style.boxShadow = online
                  ? '0 2px 12px 0 rgba(6,95,70,0.06)'
                  : '0 2px 12px 0 rgba(220,38,38,0.06)'
              }}
            >
              {/* Avatar + name */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-xl uppercase"
                    style={{
                      background: online ? 'var(--surface-mid)' : '#fee2e2',
                      color: online ? 'var(--primary)' : '#dc2626',
                      border: `2px solid ${online ? 'var(--primary-light)' : '#fca5a5'}`,
                    }}
                  >
                    {user.username?.charAt(0)}
                  </div>
                  <div>
                    <p className="font-semibold leading-tight" style={{ fontSize: '16px', color: 'var(--on-surface)' }}>
                      {user.username}
                    </p>
                    <p style={{ fontSize: '12px', color: online ? 'var(--outline)' : '#ef4444' }}>
                      {user.created_at
                        ? online
                          ? new Date(user.created_at).toLocaleTimeString('id-ID')
                          : `Terakhir: ${new Date(user.created_at).toLocaleString('id-ID')}`
                        : '—'}
                    </p>
                  </div>
                </div>
                {/* Online / Offline badge */}
                {online ? (
                  <span
                    className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
                    style={{ background: 'var(--surface-mid)', color: 'var(--primary)' }}
                  >
                    <Wifi size={10} /> Live
                  </span>
                ) : (
                  <span
                    className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
                    style={{ background: '#fee2e2', color: '#dc2626' }}
                  >
                    <WifiOff size={10} /> Offline
                  </span>
                )}
              </div>

              {/* Location */}
              <div
                className="flex items-center gap-2 px-3 py-2 text-sm"
                style={{
                  background: 'var(--surface-low)',
                  borderRadius: 'var(--radius)',
                  color: 'var(--on-surface-muted)',
                }}
              >
                <MapPin size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                <span className="font-mono truncate text-xs">
                  {user.lat && user.long
                    ? `${Number(user.lat).toFixed(5)}, ${Number(user.long).toFixed(5)}`
                    : 'GPS tidak tersedia'}
                </span>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { icon: Battery, val: `${Number(user.battery_level || 0).toFixed(0)}%`, label: 'Baterai', color: '#d97706' },
                  { icon: Thermometer, val: `${Number(user.temperature || 0).toFixed(1)}°`, label: 'Suhu', color: '#ea580c' },
                  { icon: Activity, val: `${Number(user.proximity || 0)}`, label: 'Proksimiti', color: 'var(--primary)' },
                ].map(({ icon: Icon, val, label, color }) => (
                  <div
                    key={label}
                    className="flex flex-col items-center py-2 px-1"
                    style={{ background: 'var(--surface-low)', borderRadius: 'var(--radius)', textAlign: 'center' }}
                  >
                    <Icon size={13} style={{ color, marginBottom: 2 }} />
                    <p className="font-bold" style={{ fontSize: '13px', color: 'var(--on-surface)' }}>{val}</p>
                    <p style={{ fontSize: '9px', color: 'var(--outline)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
                  </div>
                ))}
              </div>

              {/* CTA */}
              <div
                className="flex items-center justify-end gap-1 text-xs font-semibold transition-colors"
                style={{ color: online ? 'var(--primary)' : '#dc2626' }}
              >
                Lihat Dashboard <ArrowRight size={13} />
              </div>
            </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}


