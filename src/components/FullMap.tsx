'use client'

import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import dynamic from 'next/dynamic'
import { createClient } from '@/utils/supabase/client'
import {
  Calendar, CalendarDays, RefreshCw, Loader2, Layers, X, ChevronDown,
  MapPin, Users, Route, Clock, Maximize, Minimize,
} from 'lucide-react'

// ── palette for multi-user trails ──
const TRAIL_COLORS = [
  '#065f46', '#0e7490', '#7c3aed', '#d97706', '#ea580c',
  '#0891b2', '#16a34a', '#9333ea', '#b45309', '#dc2626',
]

interface Row {
  id?: number
  username?: string
  lat?: string | number | null
  long?: string | number | null
  created_at?: string
  battery_level?: number
  temperature?: number
  proximity?: number
}

type Period = 'today' | 'week' | 'custom'

function getDateRange(period: Period, dateFrom: string, dateTo: string): { from: string; to: string } {
  const pad = (n: number) => String(n).padStart(2, '0')
  const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

  if (period === 'today') {
    const t = fmt(new Date())
    return { from: t, to: t }
  }
  if (period === 'week') {
    const now = new Date()
    const day = now.getDay()
    const monday = new Date(now)
    monday.setDate(now.getDate() - ((day + 6) % 7))
    return { from: fmt(monday), to: fmt(now) }
  }
  return { from: dateFrom, to: dateTo }
}

import type { ComponentType } from 'react'
import type { Props as TrailMapProps } from '@/components/LeafletTrailMap'

// ── Lazy-load the actual LeafletMap so SSR is safe ──
const LeafletTrailMap = dynamic<TrailMapProps>(
  () => import('@/components/LeafletTrailMap') as Promise<{ default: ComponentType<TrailMapProps> }>,
  {  ssr: false,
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

export default function FullMap() {
  const supabase = createClient()
  const containerRef = useRef<HTMLDivElement>(null)

  const [period, setPeriod] = useState<Period>('today')
  const [dateFrom, setDateFrom] = useState<string>(new Date().toISOString().slice(0, 10))
  const [dateTo, setDateTo] = useState<string>(new Date().toISOString().slice(0, 10))
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<Row[]>([])
  const [selectedUser, setSelectedUser] = useState<string | null>(null)
  const [showPanel, setShowPanel] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Sync state with browser fullscreen events
  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFullscreen = useCallback(async () => {
    if (!containerRef.current) return
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen()
    } else {
      await document.exitFullscreen()
    }
  }, [])

  const fetchData = useCallback(async () => {
    setLoading(true)
    const { from, to } = getDateRange(period, dateFrom, dateTo)
    const start = `${from}T00:00:00`
    const end = `${to}T23:59:59`

    // Paginate to fetch ALL rows (no artificial limit)
    const PAGE = 1000
    let page = 0
    const collected: Row[] = []
    while (true) {
      const { data, error } = await supabase
        .from('hajjtracker')
        .select('id, username, lat, long, created_at, battery_level, temperature, proximity')
        .gte('created_at', start)
        .lte('created_at', end)
        .order('created_at', { ascending: true })
        .range(page * PAGE, (page + 1) * PAGE - 1)
      if (error || !data || data.length === 0) break
      collected.push(...data)
      if (data.length < PAGE) break
      page++
    }
    setRows(collected)
    setLoading(false)
  }, [period, dateFrom, dateTo, supabase])

  useEffect(() => { fetchData() }, [fetchData])

  // Group rows by username, filter valid GPS
  const userTrails = useMemo(() => {
    const map = new Map<string, Row[]>()
    for (const row of rows) {
      if (!row.username || row.lat == null || row.long == null) continue
      const la = Number(row.lat), lo = Number(row.long)
      if (!la && !lo) continue
      if (!map.has(row.username)) map.set(row.username, [])
      map.get(row.username)!.push(row)
    }
    return map
  }, [rows])

  const userList = useMemo(() => Array.from(userTrails.keys()), [userTrails])
  const visibleUsers = selectedUser ? [selectedUser] : userList

  // Stats
  const totalPoints = useMemo(() =>
    visibleUsers.reduce((s, u) => s + (userTrails.get(u)?.length ?? 0), 0),
    [visibleUsers, userTrails])

  const { from: rangeFrom, to: rangeTo } = getDateRange(period, dateFrom, dateTo)

  return (
    <div ref={containerRef} className="flex flex-col h-full w-full relative" style={{ minHeight: 0, background: 'var(--bg)' }}>
      {/* ── Toolbar ── */}
      <div
        className="flex flex-wrap items-center gap-3 px-5 py-3 border-b z-10"
        style={{
          background: 'rgba(249,249,255,0.95)',
          backdropFilter: 'blur(8px)',
          borderColor: 'var(--surface-high)',
        }}
      >
        {/* Period tabs */}
        <div
          className="flex gap-1 p-1"
          style={{ background: 'var(--surface-mid)', borderRadius: 'var(--radius-md)', border: '1px solid var(--surface-high)' }}
        >
          {([
            { id: 'today', label: 'Hari ini', icon: Calendar },
            { id: 'week', label: 'Minggu ini', icon: CalendarDays },
            { id: 'custom', label: 'Kustom', icon: Route },
          ] as const).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setPeriod(id)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-all"
              style={{
                borderRadius: 'var(--radius)',
                background: period === id ? 'var(--primary)' : 'transparent',
                color: period === id ? 'var(--on-primary)' : 'var(--on-surface-muted)',
                minHeight: 30,
              }}
            >
              <Icon size={11} /> {label}
            </button>
          ))}
        </div>

        {/* Custom date range */}
        {period === 'custom' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              style={inputStyle}
            />
            <span style={{ color: 'var(--outline)', fontSize: 12 }}>—</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              style={inputStyle}
            />
          </div>
        )}

        <button
          onClick={fetchData}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold disabled:opacity-50 transition-colors"
          style={{ background: 'var(--surface-high)', color: 'var(--on-surface)', borderRadius: 'var(--radius)', border: '1px solid var(--outline-soft)', minHeight: 30 }}
        >
          {loading ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />}
          Muat Ulang
        </button>

        {/* Stats chips */}
        <div className="flex items-center gap-2 ml-auto">
          <Chip icon={Users} label={`${userList.length} pengguna`} />
          <Chip icon={MapPin} label={`${totalPoints} titik GPS`} />
          <Chip icon={Clock} label={rangeFrom === rangeTo ? rangeFrom : `${rangeFrom} → ${rangeTo}`} />
          {rows.length > 0 && (
            <Chip icon={Route} label={`${rows.length} rekaman`} />
          )}
        </div>

        {/* Toggle panel */}
        <button
          onClick={() => setShowPanel((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
          style={{ background: 'var(--surface)', border: '1px solid var(--outline-soft)', borderRadius: 'var(--radius)', color: 'var(--on-surface-muted)', minHeight: 30 }}
        >
          <Layers size={11} /> Legenda <ChevronDown size={10} style={{ transform: showPanel ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
        </button>

        {/* Fullscreen toggle */}
        <button
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Keluar fullscreen' : 'Fullscreen'}
          className="flex items-center justify-center w-8 h-8 transition-colors"
          style={{ background: isFullscreen ? 'var(--primary)' : 'var(--surface)', border: '1px solid var(--outline-soft)', borderRadius: 'var(--radius)', color: isFullscreen ? 'var(--on-primary)' : 'var(--on-surface-muted)', flexShrink: 0 }}
        >
          {isFullscreen ? <Minimize size={13} /> : <Maximize size={13} />}
        </button>
      </div>

      {/* ── Map + Side Panel ── */}
      <div className="flex flex-1 relative" style={{ minHeight: 0 }}>
        {/* Map */}
        <div className="flex-1 relative" style={{ minHeight: 0 }}>
          {loading && (
            <div className="absolute inset-0 z-20 flex items-center justify-center" style={{ background: 'rgba(249,249,255,0.7)', backdropFilter: 'blur(4px)' }}>
              <div className="flex flex-col items-center gap-3">
                <Loader2 size={32} className="animate-spin" style={{ color: 'var(--primary)' }} />
                <span className="text-sm font-semibold" style={{ color: 'var(--on-surface-muted)' }}>Memuat data…</span>
              </div>
            </div>
          )}
          <LeafletTrailMap userTrails={userTrails} visibleUsers={visibleUsers} colors={TRAIL_COLORS} userList={userList} />
        </div>

        {/* Side legend panel */}
        {showPanel && (
          <div
            className="w-64 overflow-y-auto border-l flex-shrink-0"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--surface-high)',
              maxHeight: '100%',
            }}
          >
            <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--surface-high)' }}>
              <span className="font-semibold text-sm" style={{ color: 'var(--on-surface)' }}>Pengguna</span>
              {selectedUser && (
                <button
                  onClick={() => setSelectedUser(null)}
                  className="flex items-center gap-1 text-xs"
                  style={{ color: 'var(--outline)' }}
                >
                  <X size={11} /> Reset
                </button>
              )}
            </div>
            <div className="p-2 flex flex-col gap-1">
              {userList.length === 0 ? (
                <p className="text-xs text-center py-8" style={{ color: 'var(--outline)' }}>
                  Tidak ada data GPS<br />untuk periode ini
                </p>
              ) : (
                userList.map((u, i) => {
                  const trail = userTrails.get(u)!
                  const last = trail[trail.length - 1]
                  const color = TRAIL_COLORS[i % TRAIL_COLORS.length]
                  const isSelected = selectedUser === u
                  return (
                    <button
                      key={u}
                      onClick={() => setSelectedUser(isSelected ? null : u)}
                      className="w-full text-left px-3 py-2.5 transition-all"
                      style={{
                        borderRadius: 'var(--radius)',
                        background: isSelected ? `${color}15` : 'transparent',
                        border: isSelected ? `1.5px solid ${color}` : '1.5px solid transparent',
                      }}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className="inline-block w-3 h-3 rounded-full flex-shrink-0"
                          style={{ background: color, boxShadow: `0 0 0 2px ${color}33` }}
                        />
                        <span className="font-semibold text-sm truncate" style={{ color: 'var(--on-surface)' }}>{u}</span>
                      </div>
                      <div className="flex items-center justify-between" style={{ fontSize: 11, color: 'var(--outline)' }}>
                        <span>{trail.length} titik</span>
                        <span>{last?.battery_level != null ? `🔋 ${Number(last.battery_level).toFixed(0)}%` : ''}</span>
                      </div>
                      {last?.created_at && (
                        <div style={{ fontSize: 10, color: 'var(--outline-soft)', marginTop: 2 }}>
                          {new Date(last.created_at).toLocaleString('id-ID')}
                        </div>
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  background: 'var(--surface)',
  border: '1.5px solid var(--outline-soft)',
  borderRadius: 'var(--radius)',
  padding: '5px 10px',
  fontSize: '12px',
  color: 'var(--on-surface)',
}

function Chip({ icon: Icon, label }: { icon: React.ElementType<{ size?: number; style?: React.CSSProperties }>; label: string }) {
  return (
    <div
      className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs"
      style={{ background: 'var(--surface-low)', border: '1px solid var(--surface-high)', borderRadius: 'var(--radius)', color: 'var(--on-surface-muted)' }}
    >
      <Icon size={10} style={{ color: 'var(--primary)' }} /> {label}
    </div>
  )
}
