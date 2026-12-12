import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

// Stations from tail to radome [longitudinal position, radius, vertical offset].
// Both sides share a continuous profile, including the rising tail cone.
const stations = [
  [-18.8, 0, 1.24], [-18.7, 0.22, 1.23], [-17, 0.71, 0.88],
  [-15, 1.29, 0.45], [-13, 1.77, 0.14], [-11.5, 1.96, 0.02],
  [-10, 2, 0], [12, 2, 0], [14, 2, 0], [15.1, 1.94, -0.02],
  [16, 1.8, -0.09], [16.9, 1.5, -0.23], [17.6, 1.13, -0.32],
  [18.2, 0.84, -0.42], [18.6, 0.5, -0.47], [18.8, 0, -0.48],
]

function skin(side: number) {
  const pos: number[] = []
  const uv: number[] = []
  const triangles: number[] = []
  const steps = 32
  stations.forEach(([z, r, offset], i) => {
    for (let j = 0; j <= steps; j++) {
      const angle = Math.PI * (j / steps - 0.5)
      const k = pos.length / 3
      pos.push(side * r * Math.cos(angle), offset + r * Math.sin(angle), z)
      uv.push(0.5 - side * z / 37.6, j / steps)
      if (i && j) {
        const a = k - steps - 2
        if (side > 0) triangles.push(a, a + 1, k, a, k, k - 1)
        else triangles.push(a, k, a + 1, a, k - 1, k)
      }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(triangles)
  g.computeVertexNormals()
  // Match normals where the mirrored halves meet along the spine and belly.
  const n = g.attributes.normal
  for (let i = 0; i < n.count; i++) {
    if (i % (steps + 1) === 0 || i % (steps + 1) === steps) n.setX(i, 0)
  }
  g.normalizeNormals()
  return g
}

const halves = [skin(-1), skin(1)]

// One conformal paint layer per side replaces individual meshes for every window.
function paint(side: number, color: string, registration: string, tail: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 384
  const ctx = canvas.getContext('2d')!
  ctx.scale(canvas.width / 37.6, canvas.height / (2 * Math.PI))
  ctx.translate(18.8, Math.PI)
  ctx.scale(-side, 1)
  ctx.fillStyle = '#fcfcfa'
  ctx.fillRect(-19, -3.2, 38, 6.4)
  for (const [offset, ink] of [[0, '#d3ac67'], [0.11, '#ffffff'], [0.16, color]] as const) {
    ctx.fillStyle = ink
    ctx.beginPath()
    ctx.moveTo(-19, -2.3 + offset)
    ctx.bezierCurveTo(-12, 0.4 + offset, -8, 0.48 + offset, 0, 0.48 + offset)
    ctx.quadraticCurveTo(13, 0.48 + offset, 19, 1.65 + offset)
    ctx.lineTo(19, 3.2)
    ctx.lineTo(-19, 3.2)
    ctx.fill()
  }
  for (const z of [-10.7, -1.15, 0.35, 13.1]) {
    const exit = Math.abs(z) < 2
    ctx.beginPath()
    ctx.roundRect(z - 0.47, -1.05, 0.94, exit ? 1.32 : 1.93, 0.19)
    ctx.fillStyle = '#f2f5f8'
    ctx.strokeStyle = '#7d8c99'
    ctx.lineWidth = 0.042
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ba4c42'
    ctx.fillRect(z - 0.14, 0.02, 0.28, 0.05)
  }
  ctx.fillStyle = '#193047'
  for (let i = 0; i < 29; i++) {
    const z = 11.85 - i * 0.75
    ctx.beginPath()
    ctx.roundRect(z - 0.15, -0.68, 0.3, 0.43, 0.13)
    ctx.fill()
  }
  // Wrap the windscreen around the sloping nose.
  for (const [a, b, top, bottom] of [[14.9, 15.72, -1.18, -0.59], [15.79, 16.48, -1.26, -0.67], [16.54, 17.25, -2.99, -0.8]]) {
    ctx.beginPath()
    ctx.moveTo(a, top)
    ctx.lineTo(b, top)
    ctx.lineTo(b + 0.24, bottom)
    ctx.lineTo(a + 0.24, bottom)
    ctx.fill()
  }
  ctx.scale(-side, 1)
  ctx.textAlign = 'center'
  ctx.fillStyle = color
  ctx.font = 'bold 1px Arial'
  ctx.fillText(tail + '   •   MASHHAD', -side * 7.5, -1.04, 7.8)
  ctx.font = 'bold 0.45px Arial'
  ctx.fillText(registration, side * 8.5, -0.98)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

export function Fuselage({ color, registration, tail }: { color: string; registration: string; tail: string }) {
  const maps = useMemo(() => [-1, 1].map(side => paint(side, color, registration, tail)), [color, registration, tail])
  useEffect(() => () => maps.forEach(map => map.dispose()), [maps])
  return halves.map((geometry, i) => (
    <mesh key={i} geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial map={maps[i]} roughness={0.37} metalness={0.08} />
    </mesh>
  ))
}
