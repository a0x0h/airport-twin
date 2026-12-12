import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { surface } from '../materials'
import { Block, Rod } from '../primitives'
import { LightPools } from '../../scene/daylight'
import { PARK } from '../../sim/parking'
import { ROAD } from '../../sim/landside'

// Landscape studies for the open strips outside the simulated pedestrian paths.
// Each group of repeated parts is a single draw call, including its colour variants.
type Part = [x: number, y: number, z: number, w: number, h: number, d: number, color: string]
const trunks: Part[] = []
const crowns: Part[] = []
const beds: Part[] = []
const stone = '#e5dac4'
const foliage = ['#53865b', '#528466', '#73994d', '#488264', '#85a957']
const trunk = new THREE.CylinderGeometry(0.7, 1, 1, 8)
const crown = new THREE.DodecahedronGeometry(1, 1)
const box = new THREE.BoxGeometry()

function plant(x: number, z: number, cypress = false) {
  const i = trunks.length
  const h = 0.92 + 0.16 * Math.sin(i * 42)
  trunks.push([x, 1, z, 0.18, 2.4, 0.18, '#786249'])
  if (cypress) {
    crowns.push([x, 2.6 * h, z, 0.84, 2.36 * h, 0.84, i % 2 ? '#32604e' : '#39765a'])
  } else {
    for (let j = 0; j < 4; j++) {
      const a = i + j * 2.1
      const r = j === 3 ? 0 : 0.9
      crowns.push([x + r * Math.cos(a), (j === 3 ? 4.1 : 3.1) * h, z + r * Math.sin(a), 1.57 * h, 1.72 * h, 1.58 * h, foliage[(i + j) % foliage.length]])
    }
  }
}

function avenue(x: number, z: number, count: number, vertical = false, cypress = false) {
  const gap = cypress ? 3.2 : 5.6
  const w = vertical ? 3 : count * gap
  const d = vertical ? count * gap : 3
  beds.push([x, -0.1, z, w, 0.24, d, stone], [x, 0.025, z, w - 0.4, 0.05, d - 0.4, '#749358'])
  for (let i = 0; i < count; i++) {
    const t = (i - (count - 1) / 2) * gap
    plant(x + (vertical ? 0 : t), z + (vertical ? t : 0), cypress)
  }
}

avenue(-45, 0, 5, true)
avenue(-75, 15, 11)
avenue(15, 0, 4, true, true)
avenue(68, -4.5, 6)
avenue(68, 6.5, 10, false, true)
avenue(96, 14, 11)
avenue(-20, 33, 9)
avenue(-17, 53, 10)
avenue(PARK.minX - 2, 49, 6, true)
avenue(PARK.maxX + 3, 49, 6, true)
avenue(54, PARK.maxZ + 2, 13)
for (const x of [-35, 1]) avenue(x, 43, 4, true, true)

function Batch({ parts, geometry }: { parts: Part[]; geometry: THREE.BufferGeometry }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current!
    const m = new THREE.Matrix4()
    const c = new THREE.Color()
    parts.forEach(([x, y, z, w, h, d, color], i) => {
      mesh.setMatrixAt(i, m.makeScale(w, h, d).setPosition(x, y, z))
      mesh.setColorAt(i, c.set(color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [parts])
  return <instancedMesh ref={ref} args={[geometry, surface('#ffffff'), parts.length]} castShadow receiveShadow />
}

function Basin({ x, z, width }: { x: number; z: number; width: number }) {
  return (
    <group position={[x, 0, z]}>
      <Block size={[width + 4, 0.21, 8]} position={[0, -0.11, 0]} color={stone} />
      <Block size={[width, 0.31, 4.8]} position={[0, 0.14, 0]} color="#fff4dd" />
      <Block size={[width - 0.8, 0.04, 4]} position={[0, 0.3, 0]} material={surface('#48b3b0', 'gloss')} />
      {[-1, 0, 1].map(i => (
        <group key={i} position={[i * width * 0.32, 0.33, 0]}>
          <Rod radius={1.45} length={0.05} segments={8} color={stone} />
          <Rod radius={1.25} length={0.08} segments={8} color="#318e9b" />
          <Rod radius={0.43} length={0.45} position={[0, 0.24, 0]} segments={8} color={stone} />
          <Rod radius={0.85} length={0.16} position={[0, 0.54, 0]} segments={8} color="#fffae7" />
          <Rod radius={0.72} length={0.03} position={[0, 0.63, 0]} segments={8} color="#4dbfc0" />
        </group>
      ))}
      <LightPools spots={[[-width * 0.32, 0], [0, 0], [width * 0.32, 0]]} radius={3} y={0.65} color="#86ffff" strength={0.48} />
    </group>
  )
}

export function Grounds() {
  return (
    <group>
      <Batch parts={beds} geometry={box} />
      <Batch parts={trunks} geometry={trunk} />
      <Batch parts={crowns} geometry={crown} />
      <Basin x={68} z={1} width={23} />
      <Basin x={-17} z={43} width={27} />
      <Block size={[3.6, 0.18, 9.8]} position={[8.5, -0.11, ROAD.maxZ + 4.9]} color={stone} />
      <Block size={[39, 0.18, 2.4]} position={[-5, -0.11, 37.6]} color={stone} />
    </group>
  )
}
