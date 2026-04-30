'use client'

import React, { useEffect, useRef, useMemo } from 'react'
import { MapContainer, TileLayer, Polyline, Marker, Popup, CircleMarker, useMap, ZoomControl } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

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

export interface Props {
  userTrails: Map<string, Row[]>
  visibleUsers: string[]
  colors: string[]
  userList: string[]
}

// Auto-fit map bounds when data changes
function AutoBounds({ positions }: { positions: [number, number][] }) {
  const map = useMap()
  const fitted = useRef(false)

  useEffect(() => {
    if (positions.length === 0) return
    fitted.current = false
  }, [positions])

  useEffect(() => {
    if (positions.length === 0 || fitted.current) return
    try {
      const bounds = positions.reduce(
        (b, p) => b.extend(p),
        (window as any).L.latLngBounds(positions[0], positions[0])
      )
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 })
      fitted.current = true
    } catch {}
  })
  return null
}

export default function LeafletTrailMap({ userTrails, visibleUsers, colors, userList }: Props) {
  // Fix leaflet default icons
  useEffect(() => {
    import('leaflet').then((L) => {
      const icon = L.icon({
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41],
      })
      L.Marker.prototype.options.icon = icon
    })
  }, [])

  const allPositions = useMemo(() => {
    const pts: [number, number][] = []
    for (const u of visibleUsers) {
      const trail = userTrails.get(u) ?? []
      for (const r of trail) {
        if (r.lat != null && r.long != null) {
          const la = Number(r.lat), lo = Number(r.long)
          if (la !== 0 || lo !== 0) pts.push([la, lo])
        }
      }
    }
    return pts
  }, [visibleUsers, userTrails])

  // Default center: Mecca
  const defaultCenter: [number, number] = [21.3891, 39.8579]

  return (
    <MapContainer
      center={allPositions[0] ?? defaultCenter}
      zoom={13}
      scrollWheelZoom
      zoomControl={false}
      style={{ height: '100%', width: '100%', minHeight: '400px' }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ZoomControl position="bottomright" />

      <AutoBounds positions={allPositions} />

      {visibleUsers.map((username) => {
        const trail = userTrails.get(username) ?? []
        const colorIdx = userList.indexOf(username)
        const color = colors[colorIdx % colors.length]
        const positions = trail
          .filter((r) => r.lat != null && r.long != null && (Number(r.lat) !== 0 || Number(r.long) !== 0))
          .map((r) => [Number(r.lat), Number(r.long)] as [number, number])

        if (positions.length === 0) return null

        const start = positions[0]
        const end = positions[positions.length - 1]
        const startData = trail[0]
        const endData = trail[trail.length - 1]

        // Milestone: every ~10% of the trail
        const milestoneInterval = Math.max(1, Math.floor(positions.length / 10))
        const milestones = positions.filter((_, i) => i > 0 && i < positions.length - 1 && i % milestoneInterval === 0)
        const milestoneData = trail.filter((_, i) => i > 0 && i < trail.length - 1 && i % milestoneInterval === 0)

        return (
          <React.Fragment key={username}>
            {/* Trail polyline with glow effect */}
            <Polyline
              positions={positions}
              pathOptions={{ color: `${color}55`, weight: 8, lineCap: 'round', lineJoin: 'round' }}
            />
            <Polyline
              positions={positions}
              pathOptions={{ color, weight: 3, lineCap: 'round', lineJoin: 'round' }}
            />

            {/* Milestone dots */}
            {milestones.map((pos, idx) => (
              <CircleMarker
                key={`ms-${username}-${idx}`}
                center={pos}
                radius={5}
                pathOptions={{ color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 }}
              >
                <Popup>
                  <MilestonePopup username={username} row={milestoneData[idx]} color={color} label={`Titik ${idx + 1}`} />
                </Popup>
              </CircleMarker>
            ))}

            {/* START marker */}
            <CircleMarker
              center={start}
              radius={9}
              pathOptions={{ color: '#fff', weight: 3, fillColor: '#16a34a', fillOpacity: 1 }}
            >
              <Popup>
                <MilestonePopup username={username} row={startData} color="#16a34a" label="🟢 Titik Awal" />
              </Popup>
            </CircleMarker>

            {/* END marker — pulsing style via a larger ring + filled dot */}
            <CircleMarker
              center={end}
              radius={12}
              pathOptions={{ color, weight: 2, fillColor: 'transparent', fillOpacity: 0 }}
            />
            <CircleMarker
              center={end}
              radius={7}
              pathOptions={{ color: '#fff', weight: 3, fillColor: color, fillOpacity: 1 }}
            >
              <Popup>
                <MilestonePopup username={username} row={endData} color={color} label="📍 Posisi Terakhir" />
              </Popup>
            </CircleMarker>
          </React.Fragment>
        )
      })}
    </MapContainer>
  )
}

function MilestonePopup({ username, row, color, label }: { username: string; row?: Row; color: string; label: string }) {
  return (
    <div style={{ fontFamily: 'Manrope, sans-serif', minWidth: 180, fontSize: 12 }}>
      <div style={{ fontWeight: 700, fontSize: 14, color, marginBottom: 6 }}>{username}</div>
      <div style={{ color: '#6f7973', fontWeight: 600, marginBottom: 4 }}>{label}</div>
      {row?.created_at && (
        <div style={{ marginBottom: 3 }}>
          🕐 {new Date(row.created_at).toLocaleString('id-ID')}
        </div>
      )}
      {row?.lat != null && row?.long != null && (
        <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#6f7973', marginBottom: 4 }}>
          {Number(row.lat).toFixed(6)}, {Number(row.long).toFixed(6)}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
        {row?.battery_level != null && (
          <span style={{ background: '#fef3c7', color: '#92400e', borderRadius: 4, padding: '1px 6px', fontSize: 11 }}>
            🔋 {Number(row.battery_level).toFixed(0)}%
          </span>
        )}
        {row?.temperature != null && (
          <span style={{ background: '#fee2e2', color: '#991b1b', borderRadius: 4, padding: '1px 6px', fontSize: 11 }}>
            🌡️ {Number(row.temperature).toFixed(1)}°C
          </span>
        )}
      </div>
    </div>
  )
}
