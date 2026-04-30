'use client'

import React, { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

function ChangeView({ center }: { center: [number, number] }) {
  const map = useMap()
  useEffect(() => {
    map.setView(center)
  }, [center, map])
  return null
}

interface Location {
  lat: string | number
  long: string | number
  created_at: string
}

export default function UserMap({ locations }: { locations: Location[] }) {
  const [L, setL] = useState<any>(null)

  useEffect(() => {
    // Dynamically import leaflet only on the client
    import('leaflet').then((leaflet) => {
      const defaultIcon = leaflet.icon({
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
      })
      leaflet.Marker.prototype.options.icon = defaultIcon
      setL(leaflet)
    })
  }, [])

  if (!L) return <div className="w-full h-[500px] rounded-2xl flex items-center justify-center text-sm italic" style={{ background: 'var(--surface-mid)', color: 'var(--outline)', border: '1px solid var(--surface-high)' }}>Memuat peta…</div>

  if (!locations || locations.length === 0) {
    return (
      <div className="w-full h-[500px] rounded-2xl flex items-center justify-center text-sm italic" style={{ background: 'var(--surface-mid)', color: 'var(--outline)', border: '1px solid var(--surface-high)' }}>
        No location data available to map
      </div>
    )
  }

  const positions = locations.map(loc => [Number(loc.lat), Number(loc.long)] as [number, number])
  const center = positions[0]

  return (
    <div className="w-full h-[500px] rounded-2xl overflow-hidden relative z-0" style={{ border: '1px solid var(--surface-high)' }}>
      <MapContainer 
        center={center} 
        zoom={15} 
        scrollWheelZoom={true} 
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ChangeView center={center} />
        
        {/* Draw path */}
        <Polyline positions={positions} color="#10b981" weight={3} opacity={0.6} />
        
        {/* Current position marker */}
        <Marker position={center}>
          <Popup>
            <div className="text-sm font-sans">
              <strong>Current Position</strong><br />
              Time: {new Date(locations[0].created_at).toLocaleString()}
            </div>
          </Popup>
        </Marker>

        {/* Older positions as small circles */}
        {positions.slice(1, 100).map((pos, idx) => (
          <Marker 
            key={idx} 
            position={pos} 
            icon={L.divIcon({ 
              className: 'custom-div-icon', 
              html: `<div style="background-color: #0ea5e9; width: 8px; height: 8px; border-radius: 50%; border: 1px solid white;"></div>`,
              iconSize: [8, 8],
              iconAnchor: [4, 4]
            })} 
          />
        ))}
      </MapContainer>
    </div>
  )
}
