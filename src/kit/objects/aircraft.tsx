import { Fuselage } from './Fuselage'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { palette } from '../../design/tokens'
import { glow, surface } from '../materials'
import { Block, Lamp, Print, Rod } from '../primitives'

/**
 * Narrow-body jet, A320-class proportions at real scale:
 * 37.6 m long, 35.8 m span, fuselage Ø 4 m, fin top ≈ 11.8 m.
 * Origin is the fuselage centre on the ground; nose points +Z.
 * Wings and tailplanes are extruded planforms so sweep and taper read
 * correctly from the isometric camera.
 */

const FUSE_R = 2.0
const FUSE_Y = 3.3

/** Extruded planform in the XZ plane (points are [span, chord]), thickness along Y. */
function planform(pts: [number, number][], thickness: number) {
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)))
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelThickness: thickness * 0.4, bevelSize: thickness * 0.4, bevelSegments: 2 })
  // Shape lies in XY; turn it flat so Y becomes chord (Z) and extrusion becomes height.
  g.rotateX(Math.PI / 2)
  g.translate(0, thickness / 2, 0)
  return g
}

const geo = {
  engine: new THREE.LatheGeometry(
    [[0.59, -1.7], [0.85, -1.1], [1.01, 0.9], [0.99, 1.53], [0.94, 1.68], [0.86, 1.68], [0.81, 1.55], [0.8, 1.2]]
      .map(([r, z]) => new THREE.Vector2(r, z)), 36,
  ).rotateX(Math.PI / 2),
  lip: new THREE.TorusGeometry(0.9, 0.076, 8, 40),
  intake: new THREE.CircleGeometry(0.83, 36),
  fan: (() => {
    const blades = []
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI / 10
      const point = (r: number, t: number) => [r * Math.cos(a + t), r * Math.sin(a + t), 0]
      blades.push(...point(0.16, 0), ...point(0.81, 0.21), ...point(0.8, 0.38))
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3))
    g.computeVertexNormals()
    return g
  })(),
  // Right wing (toward -X), root at the fuselage side. Points: [span, chord].
  wing: planform(
    [
      [0, 3.2],
      [-15.8, -5.2],
      [-15.8, -7.0],
      [0, -3.4],
    ],
    0.22,
  ),
  tailplane: planform(
    [
      [0, 1.4],
      [-5.6, -1.6],
      [-5.6, -2.8],
      [0, -2.2],
    ],
    0.14,
  ),
  fin: (() => {
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-4.6, 6.2), new THREE.Vector2(-6.4, 6.2), new THREE.Vector2(-5.0, 0)])
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 })
    // Shape lies in XY: X is chord (toward -Z), Y is height. Rotate so chord runs along Z.
    g.rotateY(-Math.PI / 2)
    g.translate(0.1, 0, 0)
    return g
  })(),
}

function Engine({ x, running, color }: { x: number; running: boolean; color: string }) {
  const fan = useRef<THREE.Mesh>(null)
  useFrame((_, dt) => {
    if (fan.current && running) fan.current.rotation.z += dt * 4
  })
  return (
    <group position={[x, 1.4, 2.45]}>
      <mesh geometry={geo.engine} material={surface(color, 'satin')} castShadow receiveShadow />
      <mesh geometry={geo.lip} position={[0, 0, 1.66]} material={surface('#d6dbe0', 'metal')} />
      <mesh geometry={geo.intake} position={[0, 0, 1.24]} material={surface('#111c28')} />
      <mesh ref={fan} geometry={geo.fan} position={[0, 0, 1.25]} material={surface('#697885', 'metal')} />
      <mesh position={[0, 0, 1.32]} material={surface(palette.steel, 'metal')}>
        <sphereGeometry args={[0.19, 16, 12]} />
      </mesh>
      <Rod radius={0.59} length={0.7} position={[0, 0, -1.78]} rotation={[Math.PI / 2, 0, 0]} color={palette.graphite} />
      <Block size={[0.34, 0.78, 2.8]} position={[0, 0.77, -1.42]} color={palette.panel} />
    </group>
  )
}

function Gear({ x, z, h }: { x: number; z: number; h: number }) {
  return (
    <group position={[x, 0, z]}>
      <Rod radius={0.12} length={h} position={[0, h / 2 + 0.3, 0]} color={palette.steel} />
      {[-0.32, 0.32].map((dx) => (
        <mesh key={dx} position={[dx, 0.45, 0]} rotation={[0, 0, Math.PI / 2]} material={surface(palette.graphite, 'rubber')} castShadow>
          <cylinderGeometry args={[0.45, 0.45, 0.32, 20]} />
        </mesh>
      ))}
    </group>
  )
}

export function Aircraft({ livery = palette.blue, registration = 'EP-MHD', tail = 'MHD', beacon = false }: { livery?: string; registration?: string; /** Airline code painted on the fin. */ tail?: string; beacon?: boolean }) {
  const shell = surface(palette.shell, 'satin')
  const blue = surface(livery, 'satin')

  return (
    <group>
      <group position={[0, FUSE_Y, 0]}>
        <Fuselage color={livery} registration={registration} tail={tail} />
      </group>

      {/* wings (mirrored), with flap-track fairings */}
      <mesh geometry={geo.wing} position={[-FUSE_R + 0.3, FUSE_Y - 1.2, 0.6]} material={shell} castShadow receiveShadow />
      <mesh geometry={geo.wing} position={[FUSE_R - 0.3, FUSE_Y - 1.2, 0.6]} scale={[-1, 1, 1]} material={shell} castShadow receiveShadow />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Block size={[0.12, 1.4, 0.9]} radius={0.04} position={[s * 17.52, FUSE_Y - 0.5, -5.6]} rotation={[0.25, 0, 0]} color={livery} />
          <Lamp tone={s < 0 ? 'fault' : 'ok'} radius={0.12} position={[s * 17.52, FUSE_Y - 1.0, -5.25]} />
        </group>
      ))}
      <Engine x={-5.6} running={beacon} color={livery} />
      <Engine x={5.6} running={beacon} color={livery} />

      {/* tail */}
      <mesh geometry={geo.tailplane} position={[-0.6, FUSE_Y + 1.0, -16.4]} material={shell} castShadow />
      <mesh geometry={geo.tailplane} position={[0.6, FUSE_Y + 1.0, -16.4]} scale={[-1, 1, 1]} material={shell} castShadow />
      <mesh geometry={geo.fin} position={[0, FUSE_Y + 1.5, -13.2]} material={blue} castShadow />
      {[-1, 1].map(s => (
        <Print
          key={s}
          width={2.2}
          height={2.2}
          position={[s * 0.19, FUSE_Y + 4.3, -17.0]}
          rotation={[0, s * Math.PI / 2, 0]}
          draw={(ctx, w, h) => {
            ctx.fillStyle = '#ffffff'
            ctx.font = '800 ' + h * (tail.length > 2 ? 0.36 : 0.5) + 'px Inter, sans-serif'
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText(tail, w / 2, h / 2, w)
            ctx.fillStyle = '#ebc474'
            ctx.fillRect(0.18 * w, 0.82 * h, 0.64 * w, 0.05 * h)
          }}
          deps={[tail]}
        />
      ))}

      {/* landing gear */}
      <Gear x={0} z={13.4} h={1.0} />
      <Gear x={-3.8} z={-0.8} h={1.6} />
      <Gear x={3.8} z={-0.8} h={1.6} />

      {/* anti-collision beacon */}
      <mesh position={[0, FUSE_Y + FUSE_R + 0.08, 2]} material={glow(beacon ? palette.fault : '#7a3a3c', beacon ? 2.2 : 0.2)}>
        <sphereGeometry args={[0.16, 12, 8]} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Jet bridge — rotunda on the façade, telescoping tunnel, cab.       */
/* ------------------------------------------------------------------ */

const DOOR_Y = 3.4

/** `extend` is read every frame (0 retracted – 1 docked) so the bridge animates without re-rendering. */
export function JetBridge({ from, to, extend }: { from: [number, number]; to: [number, number]; extend: () => number }) {
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const full = Math.hypot(dx, dz)
  const yaw = Math.atan2(dx, dz)
  const outer = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Group>(null)
  const roof = useRef<THREE.Group>(null)
  const cab = useRef<THREE.Group>(null)

  useFrame(() => {
    // Retracted, the cab parks 5 m out from the rotunda.
    const len = 5 + (full - 5 - 1.3) * extend()
    if (outer.current) outer.current.scale.z = len * 0.55
    if (inner.current) {
      inner.current.scale.z = len * 0.55
      inner.current.position.z = 1.0 + len * 0.45
    }
    if (roof.current) roof.current.scale.z = len
    if (cab.current) cab.current.position.z = len + 1.3
  })

  return (
    <group position={[from[0], 0, from[1]]}>
      <Block size={[2.6, DOOR_Y + 1.6, 2.6]} radius={0.3} position={[0, (DOOR_Y + 1.6) / 2, 0]} />
      <Block size={[2.7, 0.14, 2.7]} position={[0, DOOR_Y + 1.6, 0]} color={palette.blue} />
      <group rotation={[0, yaw, 0]}>
        {/* tunnel: two telescoping sections modelled at unit length and scaled */}
        <group ref={outer} position={[0, 0, 1.0]}>
          <Block size={[2.4, 2.6, 1]} radius={0.06} position={[0, DOOR_Y + 0.9, 0.5]} />
        </group>
        <group ref={inner} position={[0, 0, 1.0]}>
          <Block size={[2.2, 2.4, 1]} radius={0.06} position={[0, DOOR_Y + 0.9, 0.5]} color={palette.panel} />
        </group>
        <group ref={roof} position={[0, 0, 1.0]}>
          <Block size={[2.46, 0.14, 1]} radius={0.04} position={[0, DOOR_Y + 2.23, 0.5]} color={palette.panel} />
          {[-1, 1].map(s => (
            <group key={s}>
              <Block size={[0.04, 1.24, 1]} position={[s * 1.21, DOOR_Y + 1.05, 0.5]} color="#37546b" />
              <Block size={[0.06, 0.14, 1]} position={[s * 1.21, DOOR_Y + 0.17, 0.5]} color={palette.blue} />
              {[0.2, 0.4, 0.6, 0.8].map(z => (
                <Block key={z} size={[0.05, 1.28, 0.012]} position={[s * 1.23, DOOR_Y + 1.05, z]} color={palette.steel} />
              ))}
            </group>
          ))}
        </group>
        {/* cab and drive bogie */}
        <group ref={cab}>
          <Block size={[3.0, 2.8, 2.0]} radius={0.2} position={[0, DOOR_Y + 1.0, 0]} />
          <Block size={[2.4, 0.5, 0.06]} position={[0, DOOR_Y + 1.6, 1.0]} color={palette.graphite} />
          <Rod radius={0.14} length={DOOR_Y - 0.6} position={[0, (DOOR_Y - 0.6) / 2 + 0.4, -1.2]} color={palette.steel} />
          <Block size={[1.6, 0.3, 0.6]} position={[0, 0.45, -1.2]} color={palette.graphite} />
        </group>
      </group>
    </group>
  )
}
