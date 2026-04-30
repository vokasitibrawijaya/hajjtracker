import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, BrainCircuit } from 'lucide-react'
import HARClient from './HARClient'

export const metadata: Metadata = {
  title: 'HAR Training – Hajj Tracker',
  description: 'Latih model Human Activity Recognition dengan dataset UCI HAR, MotionSense, HHAR, dan CSV sensor.',
}

export default function HARPage() {
  return (
    <main style={{ minHeight: '100vh', background: 'var(--bg)', padding: '0 0 60px' }}>
      {/* ── Header ── */}
      <header style={{
        background: 'var(--surface)',
        borderBottom: '1px solid var(--surface-high)',
        padding: '16px 24px',
        position: 'sticky',
        top: 0,
        zIndex: 10,
      }}>
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <Link href="/" className="flex items-center gap-1 text-sm font-medium hover:opacity-70 transition-opacity"
            style={{ color: 'var(--primary)' }}>
            <ArrowLeft size={16} /> Beranda
          </Link>
          <div className="flex items-center gap-2 ml-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--primary)' }}>
              <BrainCircuit size={16} color="#fff" />
            </div>
            <div>
              <h1 className="text-base font-black" style={{ color: 'var(--text-primary)', lineHeight: 1.2 }}>
                HAR Model Training
              </h1>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Human Activity Recognition
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* ── Body ── */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Description card */}
        <div className="rounded-2xl p-6 mb-8"
          style={{ background: 'var(--surface)', border: '1px solid var(--surface-high)' }}>
          <h2 className="text-lg font-black mb-2" style={{ color: 'var(--text-primary)' }}>
            🤖 Latih Model Pengenalan Aktivitas
          </h2>
          <p className="text-sm leading-relaxed mb-4" style={{ color: 'var(--text-secondary)' }}>
            Upload dataset publik (UCI HAR, MotionSense, dll.) untuk melatih model neural network
            langsung di browser menggunakan TensorFlow.js. Model yang sudah dilatih akan otomatis
            digunakan untuk memprediksi aktivitas pengguna dari data sensor real-time di halaman
            detail pengguna.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Neural Network', desc: 'Dense 128→64→6' },
              { label: 'Sensor Input', desc: 'Acc + Gyro 3-axis' },
              { label: 'Aktivitas', desc: '6 kelas HAR' },
              { label: 'Simpan Model', desc: 'IndexedDB lokal' },
            ].map(item => (
              <div key={item.label} className="rounded-xl p-3 text-center"
                style={{ background: 'var(--surface-mid)', border: '1px solid var(--surface-high)' }}>
                <p className="font-bold text-sm" style={{ color: 'var(--primary)' }}>{item.label}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Trainer component */}
        <div className="rounded-2xl p-6"
          style={{ background: 'var(--surface)', border: '1px solid var(--surface-high)' }}>
          <HARClient />
        </div>

        {/* Activity labels reference */}
        <div className="rounded-2xl p-6 mt-6"
          style={{ background: 'var(--surface)', border: '1px solid var(--surface-high)' }}>
          <h3 className="font-bold mb-3" style={{ color: 'var(--text-primary)' }}>📋 Label Aktivitas</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {[
              { n: 1, label: 'WALKING', emoji: '🚶', desc: 'Berjalan datar' },
              { n: 2, label: 'WALKING_UPSTAIRS', emoji: '🪜⬆️', desc: 'Naik tangga' },
              { n: 3, label: 'WALKING_DOWNSTAIRS', emoji: '🪜⬇️', desc: 'Turun tangga' },
              { n: 4, label: 'SITTING', emoji: '🪑', desc: 'Duduk' },
              { n: 5, label: 'STANDING', emoji: '🧍', desc: 'Berdiri diam' },
              { n: 6, label: 'LAYING', emoji: '🛌', desc: 'Berbaring' },
            ].map(item => (
              <div key={item.n} className="flex items-center gap-3 rounded-xl p-3"
                style={{ background: 'var(--surface-mid)', border: '1px solid var(--surface-high)' }}>
                <span className="text-2xl">{item.emoji}</span>
                <div>
                  <p className="font-bold text-xs" style={{ color: 'var(--text-primary)' }}>
                    {item.n}. {item.label}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}
