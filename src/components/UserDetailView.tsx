'use client'

import React, { useState, useEffect, useCallback } from 'react'
import dynamic from 'next/dynamic'
import { createClient } from '@/utils/supabase/client'
import {
  ArrowLeft, User, MapPin, Smartphone, Activity, Zap, Battery, Thermometer,
  Sun, Cpu, Radio, RotateCcw, Table2, BarChart2, Download, Calendar, CalendarDays,
  RefreshCw, Loader2,
} from 'lucide-react'
import Link from 'next/link'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, AreaChart, Area,
} from 'recharts'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'

// Dynamic imports for heavy components
const Device3D = dynamic(() => import('@/components/Device3D'), { ssr: false })
const HARPredictor = dynamic(() => import('@/components/HARPredictor'), { ssr: false })
const UserMap = dynamic(() => import('@/components/UserMap'), {
  ssr: false,
  loading: () => <div className="w-full h-[500px] rounded-2xl animate-pulse" style={{ background: 'var(--surface-mid)', border: '1px solid var(--surface-high)' }} />,
})


export default function UserDetailView({ username, initialData }: { username: string; initialData: any[] }) {
  const [data, setData] = useState(initialData)
  const [activeTab, setActiveTab] = useState<'overview' | 'charts' | 'table'>('overview')
  const [period, setPeriod] = useState<'live' | 'daily' | 'weekly'>('live')
  const [periodLoading, setPeriodLoading] = useState(false)
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().slice(0, 10))
  const [selectedWeek, setSelectedWeek] = useState<string>(() => {
    // ISO week value for input[type=week]: e.g. "2026-W17"
    const d = new Date()
    const year = d.getFullYear()
    const startOfYear = new Date(year, 0, 1)
    const week = Math.ceil(((d.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getDay() + 1) / 7)
    return `${year}-W${String(week).padStart(2, '0')}`
  })
  const supabase = createClient()

  // Live polling: fetch latest records every 5s (no WebSocket needed)
  useEffect(() => {
    if (period !== 'live') return
    async function pollLive() {
      const { data: fresh } = await supabase
        .from('hajjtracker')
        .select('*')
        .eq('username', username)
        .order('created_at', { ascending: false })
        .limit(500)
      if (fresh && fresh.length > 0) setData(fresh)
    }
    pollLive() // immediate first fetch
    const id = setInterval(pollLive, 5_000)
    return () => clearInterval(id)
  }, [supabase, username, period])

  // Fetch data for daily/weekly periods
  const fetchPeriodData = useCallback(async () => {
    if (period === 'live') { setData(initialData); return }
    setPeriodLoading(true)
    let from: Date, to: Date

    if (period === 'daily') {
      from = new Date(selectedDate)
      from.setHours(0, 0, 0, 0)
      to = new Date(selectedDate)
      to.setHours(23, 59, 59, 999)
    } else {
      // weekly: parse "YYYY-Www"
      const [yearStr, weekStr] = selectedWeek.split('-W')
      const year = parseInt(yearStr)
      const week = parseInt(weekStr)
      const jan4 = new Date(year, 0, 4)
      const startOfWeek = new Date(jan4)
      startOfWeek.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7) + (week - 1) * 7)
      from = startOfWeek
      to = new Date(startOfWeek)
      to.setDate(startOfWeek.getDate() + 6)
      to.setHours(23, 59, 59, 999)
    }

    const { data: fetched } = await supabase
      .from('hajjtracker')
      .select('*')
      .eq('username', username)
      .gte('created_at', from.toISOString())
      .lte('created_at', to.toISOString())
      .order('created_at', { ascending: false })
      .limit(2000)

    setData(fetched || [])
    setPeriodLoading(false)
  }, [period, selectedDate, selectedWeek, username, supabase, initialData])

  useEffect(() => { fetchPeriodData() }, [fetchPeriodData])

  // Export to Excel
  const exportExcel = () => {
    const rows = data.map((row) => ({
      ID: row.id,
      Timestamp: row.created_at ? new Date(row.created_at).toLocaleString() : '',
      Activity_Label: row.activity_label ?? '',
      Zone_Location: row.zone_location ?? '',
      Label_Source: row.label_source ?? '',
      Latitude: row.lat,
      Longitude: row.long,
      Acc_X: row.acc_x,
      Acc_Y: row.acc_y,
      Acc_Z: row.acc_z,
      Gyro_X: row.gyro_x,
      Gyro_Y: row.gyro_y,
      Gyro_Z: row.gyro_z,
      Proximity: row.proximity,
      Battery_Level: row.battery_level,
      Temperature: row.temperature,
      Power_Consumption: row.power_consumption,
      Current_Consumption: row.current_consumption,
      RAM_Usage: row.ram_usage,
      Light_Level: row.light_level,
      Rotation_Vector_X: row.rotation_vector_x,
      Rotation_Vector_Y: row.rotation_vector_y,
      Rotation_Vector_Z: row.rotation_vector_z,
      Rotation_Vector_W: row.rotation_vector_w,
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'HajjTracker')
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
    const periodLabel =
      period === 'daily' ? `_${selectedDate}` :
      period === 'weekly' ? `_${selectedWeek}` : '_live'
    saveAs(new Blob([buf], { type: 'application/octet-stream' }), `hajjtracker_${username}${periodLabel}.xlsx`)
  }

  const latest = data[0] || {}
  const gyro = {
    x: Number(latest.gyro_x || 0),
    y: Number(latest.gyro_y || 0),
    z: Number(latest.gyro_z || 0),
  }

  // Prepare chart data (chronological order) — downsample if > 300 points
  const rawChart = [...data].reverse()
  const step = rawChart.length > 300 ? Math.ceil(rawChart.length / 300) : 1
  const chartData = rawChart
    .filter((_, i) => i % step === 0)
    .map((row, i) => ({
      t: row.created_at
        ? period === 'weekly'
          ? new Date(row.created_at).toLocaleDateString(undefined, { weekday: 'short', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
          : new Date(row.created_at).toLocaleTimeString()
        : `#${i}`,
      battery: Number(row.battery_level || 0),
      temperature: Number(row.temperature || 0),
      light: Number(row.light_level || 0),
      ram: Number(row.ram_usage || 0),
      power: Number(row.power_consumption || 0),
      current: Number(row.current_consumption || 0),
      gyro_x: Number(row.gyro_x || 0),
      gyro_y: Number(row.gyro_y || 0),
      gyro_z: Number(row.gyro_z || 0),
      acc_x: Number(row.acc_x || 0),
      acc_y: Number(row.acc_y || 0),
      acc_z: Number(row.acc_z || 0),
      rot_x: Number(row.rotation_vector_x || 0),
      rot_y: Number(row.rotation_vector_y || 0),
      rot_z: Number(row.rotation_vector_z || 0),
      rot_w: Number(row.rotation_vector_w || 0),
      proximity: Number(row.proximity || 0),
    }))

  const tabs = [
    { id: 'overview', label: 'Ringkasan', icon: Smartphone },
    { id: 'charts', label: 'Grafik', icon: BarChart2 },
    { id: 'table', label: 'Tabel Data', icon: Table2 },
  ] as const

  // ── chart style helpers ──
  const CT = {
    contentStyle: { backgroundColor: '#fff', border: '1px solid var(--surface-high)', borderRadius: 8, fontSize: 11, color: 'var(--on-surface)' },
    labelStyle: { color: 'var(--on-surface-muted)' },
  }
  const gridStroke = 'var(--surface-highest)'
  const axTick = { fill: 'var(--outline)', fontSize: 10 }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)', fontFamily: 'Manrope, sans-serif' }}>
      {/* Top App Bar */}
      <header
        className="sticky top-0 z-50 backdrop-blur-md border-b"
        style={{ background: 'rgba(249,249,255,0.9)', borderColor: 'var(--surface-high)' }}
      >
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Back + title */}
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center justify-center w-10 h-10 rounded-xl transition-colors"
              style={{ background: 'var(--surface-mid)', color: 'var(--primary)' }}
            >
              <ArrowLeft size={18} />
            </Link>
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg uppercase"
              style={{ background: 'var(--primary)', color: 'var(--on-primary)' }}
            >
              {username?.charAt(0)}
            </div>
            <div>
              <h1 className="font-bold leading-tight" style={{ fontSize: '20px', color: 'var(--on-surface)', letterSpacing: '-0.01em' }}>
                {username}
              </h1>
              <p style={{ fontSize: '13px', color: 'var(--on-surface-muted)' }}>
                {periodLoading ? 'Memuat…' : `${data.length} rekaman`}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Period toggle */}
            <div
              className="flex gap-1 p-1"
              style={{ background: 'var(--surface-mid)', borderRadius: 'var(--radius-md)', border: '1px solid var(--surface-high)' }}
            >
              {([
                { id: 'live', label: 'Live', icon: RefreshCw },
                { id: 'daily', label: 'Harian', icon: Calendar },
                { id: 'weekly', label: 'Mingguan', icon: CalendarDays },
              ] as const).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setPeriod(id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-all"
                  style={{
                    borderRadius: 'var(--radius)',
                    background: period === id ? 'var(--primary)' : 'transparent',
                    color: period === id ? 'var(--on-primary)' : 'var(--on-surface-muted)',
                    minHeight: 32,
                  }}
                >
                  <Icon size={11} className={period === 'live' && id === 'live' ? 'animate-pulse' : ''} />
                  {label}
                </button>
              ))}
            </div>

            {period === 'daily' && (
              <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)}
                style={{ background: 'var(--surface)', border: '1.5px solid var(--outline-soft)', borderRadius: 'var(--radius)', padding: '6px 12px', fontSize: '13px', color: 'var(--on-surface)' }} />
            )}
            {period === 'weekly' && (
              <input type="week" value={selectedWeek} onChange={(e) => setSelectedWeek(e.target.value)}
                style={{ background: 'var(--surface)', border: '1.5px solid var(--outline-soft)', borderRadius: 'var(--radius)', padding: '6px 12px', fontSize: '13px', color: 'var(--on-surface)' }} />
            )}
            {period !== 'live' && (
              <button onClick={fetchPeriodData} disabled={periodLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50"
                style={{ background: 'var(--surface-high)', color: 'var(--on-surface)', borderRadius: 'var(--radius)', border: '1px solid var(--outline-soft)', minHeight: 32 }}>
                {periodLoading ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />} Refresh
              </button>
            )}
            <button onClick={exportExcel} disabled={data.length === 0}
              className="flex items-center gap-2 px-4 text-sm font-semibold transition-colors disabled:opacity-40"
              style={{ background: 'var(--primary)', color: 'var(--on-primary)', borderRadius: 'var(--radius)', minHeight: 36, paddingTop: 6, paddingBottom: 6 }}>
              <Download size={14} /> Export Excel
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 relative z-10">
        {/* Tab bar + period badge */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div
            className="flex gap-1 p-1"
            style={{ background: 'var(--surface)', border: '1.5px solid var(--surface-high)', borderRadius: 'var(--radius-md)', width: 'fit-content' }}
          >
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold transition-all"
                style={{
                  borderRadius: 'var(--radius)',
                  background: activeTab === id ? 'var(--primary)' : 'transparent',
                  color: activeTab === id ? 'var(--on-primary)' : 'var(--on-surface-muted)',
                  minHeight: 40,
                }}
              >
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>

          {period !== 'live' && (
            <div
              className="flex items-center gap-2 px-3 py-1.5 text-sm"
              style={{ background: 'var(--surface-low)', border: '1px solid var(--surface-high)', borderRadius: 'var(--radius)', color: 'var(--on-surface-muted)' }}
            >
              {period === 'daily' ? <Calendar size={13} style={{ color: 'var(--primary)' }} /> : <CalendarDays size={13} style={{ color: 'var(--primary)' }} />}
              <span className="font-semibold" style={{ color: 'var(--on-surface)' }}>
                {period === 'daily'
                  ? new Date(selectedDate).toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
                  : selectedWeek}
              </span>
              <span style={{ color: 'var(--outline)' }}>— {data.length} rekaman</span>
            </div>
          )}
        </div>

        {/* Loading / empty */}
        {periodLoading && (
          <div className="flex items-center justify-center gap-3 py-20" style={{ color: 'var(--on-surface-muted)' }}>
            <Loader2 size={28} className="animate-spin" style={{ color: 'var(--primary)' }} />
            <span className="text-lg">Memuat data {period === 'daily' ? 'harian' : 'mingguan'}…</span>
          </div>
        )}
        {!periodLoading && data.length === 0 && period !== 'live' && (
          <div className="flex flex-col items-center justify-center py-24 gap-3" style={{ color: 'var(--outline)' }}>
            <span className="text-6xl">📅</span>
            <p className="text-xl font-semibold" style={{ color: 'var(--on-surface-muted)' }}>Tidak ada data untuk periode ini</p>
            <p className="text-base">Coba pilih tanggal atau minggu lain</p>
          </div>
        )}

        {!(periodLoading || (data.length === 0 && period !== 'live')) && (
          <>
            {/* ── OVERVIEW TAB ── */}
            {activeTab === 'overview' && (
              <>
                {/* Stat cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
                  {[
                    { label: 'Baterai', val: `${Number(latest.battery_level||0).toFixed(1)}%`, icon: Battery, color: '#d97706' },
                    { label: 'Suhu', val: `${Number(latest.temperature||0).toFixed(1)}°C`, icon: Thermometer, color: '#ea580c' },
                    { label: 'Cahaya', val: `${Number(latest.light_level||0).toFixed(0)} lx`, icon: Sun, color: '#ca8a04' },
                    { label: 'RAM', val: `${Number(latest.ram_usage||0).toFixed(1)}%`, icon: Cpu, color: '#7c3aed' },
                    { label: 'Daya', val: `${Number(latest.power_consumption||0).toFixed(2)} W`, icon: Zap, color: 'var(--primary)' },
                    { label: 'Arus', val: `${Number(latest.current_consumption||0).toFixed(2)} A`, icon: Activity, color: '#0e7490' },
                  ].map(({ label, val, icon: Icon, color }) => (
                    <div key={label} className="card p-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span style={{ fontSize: '11px', color: 'var(--outline)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>{label}</span>
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${color}18` }}>
                          <Icon size={14} style={{ color }} />
                        </div>
                      </div>
                      <p className="font-bold" style={{ fontSize: '22px', color: 'var(--on-surface)', letterSpacing: '-0.01em' }}>{val}</p>
                    </div>
                  ))}
                </div>

                {/* Activity Label from Android */}
                {latest.activity_label && (() => {
                  const HAJJ_EMOJI: Record<string, string> = {
                    walking: '🚶', walking_upstairs: '🪜⬆️', walking_downstairs: '🪜⬇️',
                    sitting: '🪑', standing: '🧍', laying: '🛌', lying: '🛌',
                    tawaf: '🕋', sai: '🏃', jumrah: '🪨', mabit_mina: '⛺', mabit: '⛺',
                    crowded_idle: '👥', crowded: '👥',
                  }
                  const HAJJ_COLOR: Record<string, string> = {
                    walking: '#0284c7', walking_upstairs: '#7c3aed', walking_downstairs: '#db2777',
                    sitting: '#d97706', standing: '#059669', laying: '#64748b', lying: '#64748b',
                    tawaf: '#be123c', sai: '#b45309', jumrah: '#78350f',
                    mabit_mina: '#065f46', mabit: '#065f46',
                    crowded_idle: '#7f1d1d', crowded: '#7f1d1d',
                  }
                  const key = latest.activity_label.toLowerCase().replace(/\s+/g, '_')
                  const emoji = HAJJ_EMOJI[key] ?? '🏃'
                  const clr = HAJJ_COLOR[key] ?? 'var(--primary)'
                  return (
                    <div className="card p-5 mb-6 flex items-center gap-4">
                      <span style={{ fontSize: 48 }}>{emoji}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: 'var(--outline)' }}>Label Aktivitas (dari Perangkat)</p>
                        <p className="font-black text-2xl truncate" style={{ color: clr }}>
                          {latest.activity_label.replace(/_/g, ' ').toUpperCase()}
                        </p>
                        {latest.zone_location && (
                          <p className="text-sm mt-1" style={{ color: 'var(--on-surface-muted)' }}>
                            📍 {latest.zone_location}
                          </p>
                        )}
                      </div>
                      {latest.label_source && (
                        <span className="text-xs px-3 py-1 rounded-full font-semibold" style={{ background: `${clr}18`, color: clr }}>
                          {latest.label_source}
                        </span>
                      )}
                    </div>
                  )
                })()}

                {/* Proximity + Sensors */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
                  <div className="card p-6">
                    <div className="flex items-center justify-between mb-4">
                      <span style={{ fontSize: '11px', color: 'var(--outline)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>Proksimiti</span>
                      <Radio size={16} style={{ color: 'var(--primary)' }} />
                    </div>
                    <p className="font-bold mb-1" style={{ fontSize: '48px', color: latest.proximity > 0 ? 'var(--primary)' : 'var(--outline-soft)', lineHeight: 1 }}>
                      {latest.proximity || 0}
                    </p>
                    <p style={{ fontSize: '14px', color: 'var(--on-surface-muted)' }}>
                      {latest.proximity > 0 ? 'Perangkat dalam jangkauan dekat' : 'Tidak ada aktivitas near-field'}
                    </p>
                    <div className="mt-4 pt-4 flex justify-between text-sm" style={{ borderTop: '1px solid var(--surface-highest)' }}>
                      <span style={{ color: 'var(--outline)' }}>Update terakhir</span>
                      <span style={{ color: 'var(--on-surface)', fontWeight: 600 }}>
                        {latest.created_at ? new Date(latest.created_at).toLocaleTimeString('id-ID') : '—'}
                      </span>
                    </div>
                  </div>

                  <div className="card p-6 lg:col-span-2">
                    <div className="flex items-center justify-between mb-4">
                      <span style={{ fontSize: '11px', color: 'var(--outline)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>Stream Sensor Live</span>
                      <Zap size={16} style={{ color: 'var(--primary)' }} className="animate-pulse" />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      {(['gyro_x','gyro_y','gyro_z'] as const).map((k) => (
                        <div key={k} className="card-sm p-3">
                          <span style={{ fontSize: '10px', color: 'var(--outline)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{k.replace('_',' ')}</span>
                          <p className="font-bold mt-1" style={{ fontSize: '18px', color: 'var(--primary)', fontVariantNumeric: 'tabular-nums' }}>{Number(latest[k]||0).toFixed(2)}</p>
                        </div>
                      ))}
                      {(['acc_x','acc_y','acc_z'] as const).map((k) => (
                        <div key={k} className="card-sm p-3">
                          <span style={{ fontSize: '10px', color: 'var(--outline)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{k.replace('_',' ')}</span>
                          <p className="font-semibold mt-1" style={{ fontSize: '15px', color: 'var(--on-surface)', fontVariantNumeric: 'tabular-nums' }}>{Number(latest[k]||0).toFixed(2)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Rotation Vector */}
                <div className="card p-6 mb-6">
                  <div className="flex items-center gap-2 mb-4">
                    <RotateCcw size={16} style={{ color: '#7c3aed' }} />
                    <span style={{ fontSize: '11px', color: 'var(--outline)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>Vektor Rotasi (Quaternion)</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {(['rotation_vector_x','rotation_vector_y','rotation_vector_z','rotation_vector_w'] as const).map((k,i) => (
                      <div key={k} className="card-sm p-3">
                        <span style={{ fontSize: '10px', color: 'var(--outline)', textTransform: 'uppercase' }}>{['RV X','RV Y','RV Z','RV W'][i]}</span>
                        <p className="font-bold mt-1" style={{ fontSize: '18px', color: '#7c3aed', fontVariantNumeric: 'tabular-nums' }}>{Number(latest[k]||0).toFixed(4)}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* HAR Predictor */}
                <div className="mb-6">
                  <HARPredictor recentData={data.slice(0, 200)} />
                </div>

                {/* Map + 3D */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="space-y-3">
                    <h2 className="font-semibold flex items-center gap-2" style={{ fontSize: '18px', color: 'var(--on-surface)' }}>
                      <Smartphone size={18} style={{ color: 'var(--primary)' }} /> Orientasi Perangkat
                    </h2>
                    <Device3D gyro={gyro} />
                  </div>
                  <div className="space-y-3">
                    <h2 className="font-semibold flex items-center gap-2" style={{ fontSize: '18px', color: 'var(--on-surface)' }}>
                      <MapPin size={18} style={{ color: 'var(--primary)' }} /> Jalur Historis
                    </h2>
                    <UserMap locations={data} />
                  </div>
                </div>
              </>
            )}

            {/* ── CHARTS TAB ── */}
            {activeTab === 'charts' && (
              <div className="space-y-5">
                {[
                  {
                    title: 'Baterai & Suhu', icon: Battery, iconColor: '#d97706',
                    chart: (
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="gB" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#d97706" stopOpacity={0.2}/><stop offset="95%" stopColor="#d97706" stopOpacity={0}/></linearGradient>
                          <linearGradient id="gT" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ea580c" stopOpacity={0.2}/><stop offset="95%" stopColor="#ea580c" stopOpacity={0}/></linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                        <XAxis dataKey="t" tick={axTick} interval="preserveStartEnd" />
                        <YAxis tick={axTick} />
                        <Tooltip {...CT} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Area type="monotone" dataKey="battery" stroke="#d97706" fill="url(#gB)" name="Baterai (%)" dot={false} />
                        <Area type="monotone" dataKey="temperature" stroke="#ea580c" fill="url(#gT)" name="Suhu (°C)" dot={false} />
                      </AreaChart>
                    ),
                  },
                  {
                    title: 'Daya & Arus', icon: Zap, iconColor: 'var(--primary)',
                    chart: (
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                        <XAxis dataKey="t" tick={axTick} interval="preserveStartEnd" />
                        <YAxis tick={axTick} />
                        <Tooltip {...CT} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Line type="monotone" dataKey="power" stroke="var(--primary)" name="Daya (W)" dot={false} strokeWidth={2} />
                        <Line type="monotone" dataKey="current" stroke="#0e7490" name="Arus (A)" dot={false} strokeWidth={2} />
                      </LineChart>
                    ),
                  },
                  {
                    title: 'Cahaya & RAM', icon: Sun, iconColor: '#ca8a04',
                    chart: (
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="gL" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ca8a04" stopOpacity={0.2}/><stop offset="95%" stopColor="#ca8a04" stopOpacity={0}/></linearGradient>
                          <linearGradient id="gR" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#7c3aed" stopOpacity={0.2}/><stop offset="95%" stopColor="#7c3aed" stopOpacity={0}/></linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                        <XAxis dataKey="t" tick={axTick} interval="preserveStartEnd" />
                        <YAxis tick={axTick} />
                        <Tooltip {...CT} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Area type="monotone" dataKey="light" stroke="#ca8a04" fill="url(#gL)" name="Cahaya (lx)" dot={false} />
                        <Area type="monotone" dataKey="ram" stroke="#7c3aed" fill="url(#gR)" name="RAM (%)" dot={false} />
                      </AreaChart>
                    ),
                  },
                  {
                    title: 'Giroskop X/Y/Z', icon: RotateCcw, iconColor: '#0e7490',
                    chart: (
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                        <XAxis dataKey="t" tick={axTick} interval="preserveStartEnd" />
                        <YAxis tick={axTick} />
                        <Tooltip {...CT} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Line type="monotone" dataKey="gyro_x" stroke="#0e7490" name="Gyro X" dot={false} strokeWidth={1.5} />
                        <Line type="monotone" dataKey="gyro_y" stroke="var(--primary)" name="Gyro Y" dot={false} strokeWidth={1.5} />
                        <Line type="monotone" dataKey="gyro_z" stroke="#d97706" name="Gyro Z" dot={false} strokeWidth={1.5} />
                      </LineChart>
                    ),
                  },
                  {
                    title: 'Akselerometer X/Y/Z', icon: Activity, iconColor: 'var(--primary)',
                    chart: (
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                        <XAxis dataKey="t" tick={axTick} interval="preserveStartEnd" />
                        <YAxis tick={axTick} />
                        <Tooltip {...CT} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Line type="monotone" dataKey="acc_x" stroke="#0e7490" name="Acc X" dot={false} strokeWidth={1.5} />
                        <Line type="monotone" dataKey="acc_y" stroke="var(--primary)" name="Acc Y" dot={false} strokeWidth={1.5} />
                        <Line type="monotone" dataKey="acc_z" stroke="#d97706" name="Acc Z" dot={false} strokeWidth={1.5} />
                      </LineChart>
                    ),
                  },
                  {
                    title: 'Vektor Rotasi (X/Y/Z/W)', icon: RotateCcw, iconColor: '#7c3aed',
                    chart: (
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                        <XAxis dataKey="t" tick={axTick} interval="preserveStartEnd" />
                        <YAxis tick={axTick} />
                        <Tooltip {...CT} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Line type="monotone" dataKey="rot_x" stroke="#7c3aed" name="RV X" dot={false} strokeWidth={1.5} />
                        <Line type="monotone" dataKey="rot_y" stroke="#6366f1" name="RV Y" dot={false} strokeWidth={1.5} />
                        <Line type="monotone" dataKey="rot_z" stroke="#0e7490" name="RV Z" dot={false} strokeWidth={1.5} />
                        <Line type="monotone" dataKey="rot_w" stroke="var(--primary)" name="RV W" dot={false} strokeWidth={1.5} />
                      </LineChart>
                    ),
                  },
                  {
                    title: 'Proksimiti', icon: Radio, iconColor: 'var(--primary)', height: 200,
                    chart: (
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="gP" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#065f46" stopOpacity={0.2}/><stop offset="95%" stopColor="#065f46" stopOpacity={0}/></linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                        <XAxis dataKey="t" tick={axTick} interval="preserveStartEnd" />
                        <YAxis tick={axTick} />
                        <Tooltip {...CT} />
                        <Area type="monotone" dataKey="proximity" stroke="var(--primary)" fill="url(#gP)" name="Proksimiti" dot={false} />
                      </AreaChart>
                    ),
                  },
                ].map(({ title, icon: Icon, iconColor, chart, height = 240 }) => (
                  <div key={title} className="card p-6">
                    <h3 className="font-semibold mb-4 flex items-center gap-2" style={{ fontSize: '15px', color: 'var(--on-surface)' }}>
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${iconColor}18` }}>
                        <Icon size={14} style={{ color: iconColor }} />
                      </div>
                      {title}
                    </h3>
                    <ResponsiveContainer width="100%" height={height}>{chart}</ResponsiveContainer>
                  </div>
                ))}
              </div>
            )}

            {/* ── TABLE TAB ── */}
            {activeTab === 'table' && (
              <div className="card overflow-hidden">
                <div
                  className="px-5 py-3 flex items-center gap-2 border-b"
                  style={{ background: 'var(--surface-low)', borderColor: 'var(--surface-high)' }}
                >
                  <Table2 size={15} style={{ color: 'var(--primary)' }} />
                  <span className="font-semibold text-sm" style={{ color: 'var(--on-surface)' }}>
                    Semua Rekaman — {data.length} baris
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full" style={{ fontSize: '12px', color: 'var(--on-surface)' }}>
                    <thead>
                      <tr style={{ background: 'var(--surface-low)', borderBottom: '1px solid var(--surface-highest)' }}>
                        {['ID','Waktu','Label Aktivitas','Zona','Sumber Label','Lat','Long','Acc X','Acc Y','Acc Z','Gyro X','Gyro Y','Gyro Z','Proks','Baterai','Suhu','Daya','Arus','RAM','Cahaya','RV X','RV Y','RV Z','RV W'].map((h) => (
                          <th key={h} className="px-3 py-2.5 text-left whitespace-nowrap font-bold" style={{ color: 'var(--on-surface-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontSize: '10px' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.map((row, i) => (
                        <tr
                          key={row.id ?? i}
                          style={{
                            borderTop: '1px solid var(--surface-low)',
                            background: i === 0 ? 'rgba(6,95,70,0.04)' : 'transparent',
                          }}
                          onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = 'var(--surface-low)')}
                          onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = i === 0 ? 'rgba(6,95,70,0.04)' : 'transparent')}
                        >
                          <td className="px-3 py-2 font-mono" style={{ color: 'var(--outline)' }}>{row.id}</td>
                          <td className="px-3 py-2 whitespace-nowrap" style={{ color: 'var(--on-surface-muted)' }}>{row.created_at ? new Date(row.created_at).toLocaleString('id-ID') : '—'}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {row.activity_label ? (
                              <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{
                                background: '#be123c18', color: '#be123c',
                              }}>
                                {row.activity_label.replace(/_/g, ' ').toUpperCase()}
                              </span>
                            ) : <span style={{ color: 'var(--outline)' }}>—</span>}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs" style={{ color: 'var(--on-surface-muted)' }}>{row.zone_location ?? '—'}</td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs" style={{ color: 'var(--outline)' }}>{row.label_source ?? '—'}</td>
                          <td className="px-3 py-2 font-mono">{row.lat ?? '—'}</td>
                          <td className="px-3 py-2 font-mono">{row.long ?? '—'}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: '#0e7490' }}>{Number(row.acc_x||0).toFixed(3)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: '#0e7490' }}>{Number(row.acc_y||0).toFixed(3)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: '#0e7490' }}>{Number(row.acc_z||0).toFixed(3)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: 'var(--primary)' }}>{Number(row.gyro_x||0).toFixed(3)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: 'var(--primary)' }}>{Number(row.gyro_y||0).toFixed(3)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: 'var(--primary)' }}>{Number(row.gyro_z||0).toFixed(3)}</td>
                          <td className="px-3 py-2 font-mono font-bold" style={{ color: 'var(--primary)' }}>{Number(row.proximity||0)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: '#d97706' }}>{Number(row.battery_level||0).toFixed(1)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: '#ea580c' }}>{Number(row.temperature||0).toFixed(1)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: 'var(--primary)' }}>{Number(row.power_consumption||0).toFixed(3)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: '#0e7490' }}>{Number(row.current_consumption||0).toFixed(3)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: '#7c3aed' }}>{Number(row.ram_usage||0).toFixed(1)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: '#ca8a04' }}>{Number(row.light_level||0).toFixed(1)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: '#7c3aed' }}>{Number(row.rotation_vector_x||0).toFixed(4)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: '#7c3aed' }}>{Number(row.rotation_vector_y||0).toFixed(4)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: '#7c3aed' }}>{Number(row.rotation_vector_z||0).toFixed(4)}</td>
                          <td className="px-3 py-2 font-mono" style={{ color: '#7c3aed' }}>{Number(row.rotation_vector_w||0).toFixed(4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

