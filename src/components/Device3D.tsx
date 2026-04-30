'use client'

import React, { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'

// Simple helper component to draw a rounded box manually or use basic geometries
// Since RoundedBox from drei might be causing issues (or its dependencies), we'll use a basic box with bevels if possible, or just a BoxGeometry for maximum safety.
function Smartphone({ gyro }: { gyro: { x: number; y: number; z: number } }) {
  const groupRef = useRef<THREE.Group>(null!)

  useFrame((state) => {
    if (groupRef.current) {
      // Base rotation so it's viewed at an angle, making it obviously 3D
      const baseRotationX = 0.2 // Tilt forward slightly
      const baseRotationY = -Math.PI / 6 // Rotate to show the side and screen
      const baseRotationZ = 0

      // Add gyro rotation
      // Menggunakan multiplier agar gerakan lebih sensitif
      const SENSITIVITY = 2.0 // Sesuaikan nilai ini jika masih kurang atau terlalu sensitif
      const targetRotationX = baseRotationX + (gyro.x * SENSITIVITY)
      const targetRotationY = baseRotationY + (gyro.y * SENSITIVITY)
      const targetRotationZ = baseRotationZ + (gyro.z * SENSITIVITY)

      // Add subtle floating animation
      const t = state.clock.getElapsedTime()
      groupRef.current.position.y = Math.sin(t * 2) * 0.1

      // Smoothly interpolate current rotation to target rotation
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotationX, 0.05)
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotationY, 0.05)
      groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, targetRotationZ, 0.05)
    }
  })

  return (
    <group ref={groupRef}>
      {/* Main Body / Casing */}
      <mesh>
        <boxGeometry args={[2.2, 4.4, 0.25]} />
        <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.5} />
      </mesh>

      {/* Screen (slightly protruding forward) */}
      <mesh position={[0, 0, 0.13]}>
        <boxGeometry args={[2.0, 4.2, 0.01]} />
        <meshStandardMaterial color="#020617" metalness={0.8} roughness={0.2} emissive="#0ea5e9" emissiveIntensity={0.1} />
      </mesh>

      {/* Camera Module Base (protruding backward) */}
      <mesh position={[-0.5, 1.4, -0.15]}>
        <boxGeometry args={[0.8, 1.0, 0.08]} />
        <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} />
      </mesh>
      
      {/* Camera Lenses */}
      <mesh position={[-0.5, 1.6, -0.19]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.04, 32]} />
        <meshStandardMaterial color="#000000" metalness={0.9} roughness={0.1} />
      </mesh>
      <mesh position={[-0.5, 1.1, -0.19]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.04, 32]} />
        <meshStandardMaterial color="#000000" metalness={0.9} roughness={0.1} />
      </mesh>

      {/* Apple/Logo placeholder */}
      <mesh position={[0, 0, -0.13]}>
        <circleGeometry args={[0.2, 32]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.5} roughness={0.5} />
      </mesh>
    </group>
  )
}

export default function Device3D({ gyro }: { gyro: { x: number; y: number; z: number } }) {
  return (
    <div className="w-full h-[400px] rounded-2xl overflow-hidden relative" style={{ background: 'linear-gradient(to bottom, var(--surface), var(--surface-low))', border: '1px solid var(--surface-high)' }}>
      <div className="absolute top-4 left-4 z-10 pointer-events-none">
        <h3 className="text-slate-400 text-xs font-bold uppercase tracking-widest flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span>
          3D Device Orientation
        </h3>
        <p className="text-slate-500 text-[10px] mt-1">Interaktif: Drag untuk memutar</p>
      </div>
      <Canvas shadows camera={{ position: [0, 0, 7], fov: 45 }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[5, 10, 7]} intensity={1.5} castShadow />
        <directionalLight position={[-5, -5, -5]} intensity={0.8} />
        <pointLight position={[0, 0, 5]} intensity={0.5} />
        
        <Smartphone gyro={gyro} />
        
        <OrbitControls enableZoom={false} enablePan={false} autoRotate={false} />
      </Canvas>
    </div>
  )
}
