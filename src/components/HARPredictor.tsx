'use client'

/**
 * HARPredictor – Real-time Human Activity Recognition prediction widget.
 *
 * Loads the trained model from IndexedDB (saved by HARTrainer) and runs
 * inference every time new sensor data arrives.
 *
 * Props:
 *   recentData – last N rows from hajjtracker table (expects fields:
 *                acc_x, acc_y, acc_z, gyro_x, gyro_y, gyro_z)
 */

import React, { useEffect, useState, useRef } from 'react'
import { Activity, AlertTriangle, Cpu } from 'lucide-react'
import { HAR_LABELS, MODEL_KEY, extractWindowFeatures } from './HARTrainer'

let tf: typeof import('@tensorflow/tfjs') | null = null
async function getTF() {
  if (!tf) tf = await import('@tensorflow/tfjs')
  return tf
}

// ── emoji map ─────────────────────────────────────────────────────────────────
const ACTIVITY_EMOJI: Record<string, string> = {
  // Umum
  WALKING: '🚶',
  WALKING_UPSTAIRS: '🪜⬆️',
  WALKING_DOWNSTAIRS: '🪜⬇️',
  SITTING: '🪑',
  STANDING: '🧍',
  LAYING: '🛌',
  // Haji
  TAWAF: '🕋',
  SAI: '🏃',
  JUMRAH: '🪨',
  MABIT_MINA: '⛺',
  CROWDED_IDLE: '👥',
}

const ACTIVITY_COLOR: Record<string, string> = {
  // Umum
  WALKING: '#0284c7',
  WALKING_UPSTAIRS: '#7c3aed',
  WALKING_DOWNSTAIRS: '#db2777',
  SITTING: '#d97706',
  STANDING: '#059669',
  LAYING: '#64748b',
  // Haji
  TAWAF: '#be123c',
  SAI: '#b45309',
  JUMRAH: '#78350f',
  MABIT_MINA: '#065f46',
  CROWDED_IDLE: '#7f1d1d',
}

interface NormParams { mins: number[]; maxs: number[]; numFeatures: number }

interface Props {
  recentData: {
    acc_x?: number | null; acc_y?: number | null; acc_z?: number | null
    gyro_x?: number | null; gyro_y?: number | null; gyro_z?: number | null
    activity_label?: string | null
    zone_location?: string | null
  }[]
}

export default function HARPredictor({ recentData }: Props) {
  const [prediction, setPrediction] = useState<string | null>(null)
  const [probabilities, setProbabilities] = useState<number[]>([])
  const [modelLoaded, setModelLoaded] = useState(false)
  const [modelMissing, setModelMissing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const modelRef = useRef<import('@tensorflow/tfjs').LayersModel | null>(null)
  const normRef = useRef<NormParams | null>(null)
  const WINDOW = 128

  // ── Load model on mount ───────────────────────────────────────────────────
  useEffect(() => {
    ;(async () => {
      try {
        const tfLib = await getTF()
        const model = await tfLib.loadLayersModel(MODEL_KEY)
        modelRef.current = model

        const normRaw = sessionStorage.getItem('har-norm')
        if (normRaw) normRef.current = JSON.parse(normRaw)

        setModelLoaded(true)
      } catch {
        setModelMissing(true)
      }
    })()
  }, [])

  // ── Run inference whenever recentData changes ─────────────────────────────
  useEffect(() => {
    if (!modelRef.current || !modelLoaded) return

    ;(async () => {
      try {
        // build raw rows from the latest WINDOW data points
        const rows = recentData
          .filter(d =>
            d.acc_x != null && d.acc_y != null && d.acc_z != null &&
            d.gyro_x != null && d.gyro_y != null && d.gyro_z != null
          )
          .slice(-WINDOW)
          .map(d => [d.acc_x!, d.acc_y!, d.acc_z!, d.gyro_x!, d.gyro_y!, d.gyro_z!])

        if (rows.length < 20) return  // not enough data yet

        const tfLib = await getTF()
        const norm = normRef.current

        let feats: number[]
        const numF = (modelRef.current!.inputs[0].shape[1] as number) ?? 12

        if (numF <= 20) {
          // raw-CSV model (12 features)
          feats = extractWindowFeatures(rows)
        } else {
          // UCI model (561 features) – pad/truncate the 12 stats to match size
          // We fill with zeros since we can't reproduce the full 561-feature pipeline
          const base = extractWindowFeatures(rows)
          feats = [...base, ...Array(numF - base.length).fill(0)]
        }

        // apply normalization if available
        if (norm && feats.length === norm.numFeatures) {
          feats = feats.map((v, i) => {
            const range = norm.maxs[i] - norm.mins[i]
            return range === 0 ? 0 : (v - norm.mins[i]) / range
          })
        }

        const input = tfLib.tensor2d([feats])
        const output = modelRef.current!.predict(input) as import('@tensorflow/tfjs').Tensor
        const probs = Array.from(await output.data() as Float32Array)
        input.dispose(); output.dispose()

        const maxIdx = probs.indexOf(Math.max(...probs))
        setPrediction(HAR_LABELS[maxIdx])
        setProbabilities(probs)
      } catch (e: any) {
        setError(e.message)
      }
    })()
  }, [recentData, modelLoaded])

  // ── Render ────────────────────────────────────────────────────────────────
  if (modelMissing) {
    return (
      <div className="rounded-xl p-4 flex items-start gap-3"
        style={{ background: '#fffbeb', border: '1px solid #fcd34d' }}>
        <AlertTriangle size={18} style={{ color: '#d97706' }} className="shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-sm" style={{ color: '#92400e' }}>Model HAR belum dilatih</p>
          <p className="text-xs mt-0.5" style={{ color: '#b45309' }}>
            Pergi ke halaman <a href="/har" className="underline font-medium">🤖 Training HAR</a> untuk
            melatih model dengan dataset UCI HAR atau CSV sensor.
          </p>
        </div>
      </div>
    )
  }

  if (!modelLoaded) {
    return (
      <div className="rounded-xl p-4 flex items-center gap-3"
        style={{ background: 'var(--surface-mid)', border: '1px solid var(--surface-high)' }}>
        <Cpu size={16} className="animate-pulse" style={{ color: 'var(--primary)' }} />
        <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>Memuat model HAR…</span>
      </div>
    )
  }

  const color = prediction ? (ACTIVITY_COLOR[prediction] ?? 'var(--primary)') : 'var(--primary)'

  // Latest raw label sent from Android client
  const latestRaw = recentData[0]
  const rawLabel = latestRaw?.activity_label?.toUpperCase().replace(/\s+/g, '_') ?? null
  const rawZone = latestRaw?.zone_location ?? null
  const rawColor = rawLabel ? (ACTIVITY_COLOR[rawLabel] ?? '#64748b') : '#64748b'

  return (
    <div className="rounded-xl p-5"
      style={{ background: 'var(--surface-mid)', border: `1px solid ${color}33` }}>
      <div className="flex items-center gap-2 mb-4">
        <Activity size={16} style={{ color }} />
        <span className="font-bold text-sm" style={{ color }}>Prediksi Aktivitas (HAR)</span>
        <span className="ml-auto text-xs px-2 py-0.5 rounded-full font-medium"
          style={{ background: `${color}22`, color }}>
          Live
        </span>
      </div>

      {/* Ground truth label from Android client */}
      {rawLabel && (
        <div className="flex items-center gap-2 mb-4 px-3 py-2 rounded-lg"
          style={{ background: `${rawColor}14`, border: `1px solid ${rawColor}44` }}>
          <span style={{ fontSize: 20 }}>{ACTIVITY_EMOJI[rawLabel] ?? '📡'}</span>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: rawColor }}>
              Label dari Perangkat
            </p>
            <p className="text-sm font-black truncate" style={{ color: rawColor }}>
              {rawLabel.replace(/_/g, ' ')}
            </p>
          </div>
          {rawZone && (
            <span className="text-xs px-2 py-0.5 rounded-full font-semibold shrink-0"
              style={{ background: `${rawColor}22`, color: rawColor }}>
              📍 {rawZone}
            </span>
          )}
        </div>
      )}


      {prediction ? (
        <>
          {/* Main prediction badge */}
          <div className="flex items-center gap-3 mb-5">
            <span style={{ fontSize: 40 }}>{ACTIVITY_EMOJI[prediction] ?? '🏃'}</span>
            <div>
              <p className="text-2xl font-black" style={{ color }}>{prediction.replace(/_/g, ' ')}</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Confidence: <strong style={{ color }}>{(Math.max(...probabilities) * 100).toFixed(1)}%</strong>
              </p>
            </div>
          </div>

          {/* All class probabilities */}
          <div className="space-y-1.5">
            {HAR_LABELS.map((label, i) => {
              const pct = ((probabilities[i] ?? 0) * 100).toFixed(1)
              const isTop = label === prediction
              return (
                <div key={label} className="flex items-center gap-2">
                  <span className="text-xs w-40 shrink-0 font-medium truncate"
                    style={{ color: isTop ? (ACTIVITY_COLOR[label] ?? 'var(--primary)') : 'var(--text-secondary)' }}>
                    {ACTIVITY_EMOJI[label]} {label.replace(/_/g, ' ')}
                  </span>
                  <div className="flex-1 rounded-full h-1.5" style={{ background: 'var(--surface-high)' }}>
                    <div className="h-1.5 rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        background: isTop ? (ACTIVITY_COLOR[label] ?? 'var(--primary)') : 'var(--surface-high)',
                      }} />
                  </div>
                  <span className="text-xs w-10 text-right"
                    style={{ color: isTop ? (ACTIVITY_COLOR[label] ?? 'var(--primary)') : 'var(--text-secondary)' }}>
                    {pct}%
                  </span>
                </div>
              )
            })}
          </div>

          {recentData.length < WINDOW && (
            <p className="text-xs mt-3" style={{ color: 'var(--text-secondary)' }}>
              ⚠️ Buffer data: {recentData.length}/{WINDOW} sampel — akurasi akan meningkat seiring waktu
            </p>
          )}
        </>
      ) : (
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Menunggu data sensor (min. 20 sampel)…
        </p>
      )}

      {error && (
        <p className="text-xs mt-2" style={{ color: '#dc2626' }}>Error: {error}</p>
      )}
    </div>
  )
}
