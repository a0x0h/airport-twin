import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Block, Print, Rod } from '../primitives'

type SurfaceKind = 'forecourt' | 'granite' | 'soffit'

/** Repeating material swatches based on the public-facing terminal finishes. */
export function useTerminalSurface(kind: SurfaceKind, width: number, depth: number) {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')!
    const colors = {
      forecourt: ['#ddd3bd', '#e4dac3', '#d2c7af', '#ae9688'],
      granite: ['#dedad2', '#d6d3ce', '#e3ded8', '#99978f'],
      soffit: ['#eee9df', '#e9e3d8', '#e3ddd2', '#e9e3d8'],
    }[kind]
    ctx.fillStyle = kind === 'forecourt' ? '#9a8b7b' : '#aaa59b'
    ctx.fillRect(0, 0, 256, 256)
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillStyle = colors[(col * 5 + row * 7) % 3]
        ctx.fillRect(col * 64 + 1, row * 64 + 1, 63, 63)
      }
    }
    if (kind === 'forecourt') {
      ctx.fillStyle = colors[3]
      ctx.fillRect(0, 0, 256, 21)
      ctx.fillRect(0, 0, 21, 256)
    }
    if (kind !== 'soffit') {
      for (let i = 0; i < 3500; i++) {
        const x = (i * 43.13 + Math.sin(i) * 17 + 256) % 256
        const y = (i * 73.37 + Math.cos(i * 5) * 23 + 256) % 256
        ctx.fillStyle = i % 3 ? 'rgba(63, 48, 36, 0.10)' : 'rgba(255, 255, 255, 0.24)'
        ctx.fillRect(x, y, i % 2 + 0.5, 1)
      }
    }
    const texture = new THREE.CanvasTexture(canvas)
    const module = kind === 'soffit' ? 3 : 4
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(width / module, depth / module)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    return texture
  }, [kind, width, depth])
  useEffect(() => () => map.dispose(), [map])
  return map
}

export function TerminalFloor({ bounds, kind }: {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
  kind: 'forecourt' | 'granite'
}) {
  const { minX, maxX, minZ, maxZ } = bounds
  const width = maxX - minX
  const depth = maxZ - minZ
  const map = useTerminalSurface(kind, width, depth)
  return (
    <mesh position={[(minX + maxX) / 2, 0.001, (minZ + maxZ) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial map={map} roughness={kind === 'granite' ? 0.38 : 0.58} />
    </mesh>
  )
}

export function DeparturesSign({ x, z, roof }: { x: number; z: number; roof: boolean }) {
  return (
    <group position={[x, roof ? 7.72 : 3.8, z]} scale={roof ? 1.65 : 1}>
      <Block size={[6.5, 1.04, 0.22]} color="#172d47" />
      <Print width={6.35} height={0.92} position={[0, 0, 0.115]} emissive draw={(ctx, w, h) => {
        ctx.fillStyle = '#172d47'
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = '#e9c477'
        ctx.fillRect(0, h - 3, w, 3)
        ctx.font = `700 ${h * 0.38}px Inter, sans-serif`
        ctx.textBaseline = 'middle'
        ctx.fillText('MHD', w * 0.055, h * 0.5)
        ctx.fillStyle = '#ffffff'
        ctx.textAlign = 'right'
        ctx.font = `700 ${h * 0.32}px Vazirmatn, Tahoma, 'Segoe UI', sans-serif`
        ctx.fillText('فرودگاه بین‌المللی شهید هاشمی‌نژاد مشهد', w * 0.96, h * 0.33, w * 0.72)
        ctx.font = `600 ${h * 0.21}px Inter, sans-serif`
        ctx.fillText('MASHHAD INTERNATIONAL AIRPORT', w * 0.96, h * 0.72)
      }} />
    </group>
  )
}

export function CheckInBackdrop({ width, x, z }: { width: number; x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <Block size={[width, 1.98, 0.16]} position={[0, 0.99, 0]} color="#dbd6ca" />
      <Block size={[width, 0.13, 0.018]} position={[0, 1.34, 0.09]} color="#438572" />
      <Block size={[width, 0.08, 0.018]} position={[0, 1.02, 0.09]} color="#aa5259" />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (width / 2 + 0.55), 0, 0]}>
          <Rod radius={0.35} length={3.5} position={[0, 1.75, 0]} color="#c6a463" segments={24} />
          <Rod radius={0.4} length={0.13} position={[0, 3.44, 0]} color="#e3c88e" />
          <Rod radius={0.4} length={0.14} position={[0, 0.07, 0]} color="#b4a894" />
        </group>
      ))}
    </group>
  )
}
