import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { APRON, NOSE_Z, STAND_X } from '../../sim/airside'

// Low contrast concrete joints and paint share one texture. The long-distance
// taxi lines remain geometry so that they stay sharp at grazing angles.
function makePavement() {
  const { minX, maxX, minZ, maxZ } = APRON
  const w = maxX - minX
  const d = maxZ - minZ
  const canvas = document.createElement('canvas')
  canvas.width = 4096
  canvas.height = Math.round(canvas.width * d / w)
  const ctx = canvas.getContext('2d')!
  ctx.scale(canvas.width / w, canvas.height / d)
  ctx.translate(-minX, -minZ)
  ctx.fillStyle = '#828f9b'
  ctx.fillRect(minX, minZ, w, d)
  for (let x = minX; x < maxX; x += 6) {
    for (let z = -62; z < maxZ; z += 6) {
      ctx.fillStyle = ['#b2b9bd', '#b0b8bd', '#b4bcc0', '#afb8be'][Math.abs((x * 17 + z * 23) % 7) % 4]
      ctx.fillRect(x, z, 5.94, 5.94)
    }
  }
  ctx.strokeStyle = '#faf9eb'
  ctx.lineWidth = 0.13
  for (const z of [-59, -62]) {
    ctx.beginPath()
    ctx.moveTo(minX, z)
    ctx.lineTo(maxX, z)
    ctx.stroke()
  }
  STAND_X.forEach((x, i) => {
    ctx.save()
    ctx.translate(x, NOSE_Z)
    ctx.strokeStyle = '#cf645c'
    ctx.lineWidth = 0.16
    ctx.beginPath()
    ctx.moveTo(-12, 4)
    for (const [px, pz] of [[-12, -9], [-19, -15], [-19, -30], [-10, -33], [-10, -39], [10, -39], [10, -33], [19, -30], [19, -15], [12, -9], [12, 4]]) {
      ctx.lineTo(px, pz)
    }
    ctx.stroke()
    ctx.fillStyle = '#404c55'
    ctx.fillRect(2, -37, 5, 2.8)
    ctx.fillStyle = '#ffcb47'
    ctx.font = 'bold 2.4px Arial'
    ctx.textAlign = 'center'
    ctx.fillText('A' + (i + 1), 4.5, -34.75)
    for (const s of [-1, 1]) {
      ctx.save()
      ctx.translate(s * 15.9, -4)
      ctx.strokeStyle = '#fffefa'
      ctx.strokeRect(-2.2, -5, 4.4, 10)
      ctx.beginPath()
      for (let j = 0; j < 8; j++) {
        ctx.moveTo(-2.2, -4.8 + j * 1.1)
        ctx.lineTo(2.2, -2.7 + j * 1.1)
      }
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()
  })
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

export function ApronSurface() {
  const map = useMemo(makePavement, [])
  useEffect(() => () => map.dispose(), [map])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(APRON.minX + APRON.maxX) / 2, -0.19, (APRON.minZ + APRON.maxZ) / 2]} receiveShadow>
      <planeGeometry args={[APRON.maxX - APRON.minX, APRON.maxZ - APRON.minZ]} />
      <meshStandardMaterial map={map} roughness={0.9} />
    </mesh>
  )
}
