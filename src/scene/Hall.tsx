import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CameraControls, Html } from '@react-three/drei'
import * as THREE from 'three'
import { upcoming, flightStatus, hhmm } from '../data/flights'
import { palette } from '../design/tokens'
import { useHall, type Zone } from '../hallStore'
import { glass, surface } from '../kit/materials'
import { Grounds } from '../kit/objects/Grounds'
import { ApronSurface } from '../kit/objects/ApronSurface'
import { Aircraft, JetBridge } from '../kit/objects/aircraft'
import { BaggageCart, BaggageTug, ControlTower } from '../kit/objects/airside'
import { EGate, GatePodium, ServiceDesk, ShopFront } from '../kit/objects/gate'
import { Bench, CafeCounter, CafeTable, CanopyRoof, CANOPY_Y, Car, CurbLight, FA, FlowerBox, Lift, Lightbox, PalmPlanter, PrayerRugs, StreetLamp, TreeColumn } from '../kit/objects/mashhad'
import { CheckInBackdrop, DeparturesSign, TerminalFloor } from '../kit/objects/mhdSurfaces'
import { Person, PersonLite, type Motion } from '../kit/objects/Person'
import { ReclaimTable, SearchStation, Tray, TrayReturn, WalkthroughArch, XRayScanner } from '../kit/objects/security'
import { BagDrop, CheckInCounter, FlightBoard, Planter, QueueLane, SeatingRow, type BoardRow } from '../kit/objects/terminal'
import { Block, Print, Rod } from '../kit/primitives'
import { aircraftAt, AIRCRAFT_LENGTH, APRON, EXIT_X, LINEUP_X, RUNWAY_W, RUNWAYS, TAXI_LINES, type Runway, bridgeRoot, CAFE, CONC, LIFT_AT, PRAYER, doorPoint, gates as gateSpots, NOSE_Z, REBOOK, SHOP, STAND_X, TAXIWAY_Z, type AircraftPose, type GateSpot } from '../sim/airside'
import { DOOR, EXIT, HALL, SEC_EXIT, queueOrigin, queueSpec, queueYaw, SEC, secQueueOrigin, secQueueSpec, secQueueYaw } from '../sim/hallLayout'
import { DAY_START, hourOfDay, type Carousel, type Counter, type Lane, type Officer, type Pax, type Taxi } from '../sim/hallSim'
import { DayLight, LightPools, sky, useNightGlow } from './daylight'
import { BAYS, CANOPY, CANOPY_COLUMNS, CAR_PARK, CURB_Z, DROP_Z, PICKUP_BAYS, PLAZA, rankX, ROAD, THROUGH_Z, vehiclePose, type Vehicle } from '../sim/landside'
import { ARR, ARR_AXIS, ARR_DOOR, ARR_ENTRY, PARTITION_Z, RAIL } from '../sim/arrivals'
import { BaggageCarousel, BarrierRail, CAROUSEL_TOP, CurbSign, SlidingDoors, Suitcase } from '../kit/objects/arrivals'
import { BarrierGate, ParkingSign, PayStation } from '../kit/objects/parking'
import { AISLES, BARRIER_Z, EAST_LANE_X, PARK, SPINE_X, STALL_SIZE, stalls, WEST_LANE_X, type ParkCar } from '../sim/parking'
import { Brackets, canvasProps, frameBox, HOME_DIR, Line, overlayInsets, resetAngle } from './shared'

const simHour = () => hourOfDay(useHall.getState().sim.t)
const wallClock = () => DAY_START + useHall.getState().sim.t

/* ------------------------------------------------------------------ */
/* Building shell                                                      */
/* ------------------------------------------------------------------ */

const WALL_H = 0.9
const WALL_T = 0.18
const FACADE_H = 4.2

function Wall({ from, to, h = WALL_H }: { from: [number, number]; to: [number, number]; h?: number }) {
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const len = Math.hypot(dx, dz)
  const yaw = -Math.atan2(dz, dx)
  return (
    <group position={[(from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2]} rotation={[0, yaw, 0]}>
      <Block size={[len, h, WALL_T]} position={[0, h / 2, 0]} />
      <Block size={[len + 0.02, 0.05, WALL_T + 0.04]} position={[0, h + 0.02, 0]} color={palette.panel} />
    </group>
  )
}

function Portal({ at, yaw, width, label, arrow, fa }: { at: [number, number]; yaw: number; width: number; label: string; arrow?: boolean; fa?: string }) {
  return (
    <group position={[at[0], 0, at[1]]} rotation={[0, yaw, 0]}>
      {[-1, 1].map((s) => (
        <Block key={s} size={[0.22, 2.5, 0.3]} position={[(s * (width + 0.22)) / 2, 1.25, 0]} />
      ))}
      <Block size={[width + 0.66, 0.36, 0.34]} position={[0, 2.62, 0]} />
      <Block size={[width + 0.68, 0.08, 0.36]} position={[0, 2.48, 0]} color={palette.blue} />
      <Print
        width={width * 0.86}
        height={0.24}
        position={[0, 2.64, 0.172]}
        draw={(ctx, w, h) => {
          ctx.fillStyle = palette.shell
          ctx.fillRect(0, 0, w, h)
          ctx.fillStyle = palette.ink
          ctx.font = `600 ${h * 0.56}px Inter, sans-serif`
          ctx.textBaseline = 'middle'
          ctx.textAlign = fa ? 'left' : 'center'
          ctx.fillText(arrow ? `${label}  →` : label, fa ? h * 0.3 : w / 2, h * 0.54)
          if (fa) {
            ctx.textAlign = 'right'
            ctx.fillStyle = palette.blue
            ctx.font = FA(h * 0.5)
            ctx.fillText(fa, w - h * 0.3, h * 0.54)
          }
        }}
      />
    </group>
  )
}

/** Overhead fascia sign on two posts. */
function Fascia({ x, z, width, title, sub, fa }: { x: number; z: number; width: number; title: string; sub: string; fa?: string }) {
  return (
    <group position={[x, 0, z]}>
      {[-1, 1].map((s) => (
        <Rod key={s} radius={0.06} length={3.4} position={[(s * (width - 0.6)) / 2, 1.7, -0.05]} color={palette.steel} />
      ))}
      <Block size={[width, 0.8, 0.16]} position={[0, 3.55, 0]} />
      <Block size={[width + 0.02, 0.07, 0.17]} position={[0, 3.18, 0]} color={palette.blue} />
      <Print
        width={width - 0.4}
        height={0.62}
        position={[0, 3.58, 0.082]}
        draw={(ctx, w, h) => {
          ctx.fillStyle = palette.shell
          ctx.fillRect(0, 0, w, h)
          ctx.textBaseline = 'middle'
          ctx.fillStyle = palette.blue
          ctx.font = `700 ${h * 0.5}px Inter, sans-serif`
          ctx.fillText(title, 0, h * 0.52)
          const tw = ctx.measureText(title).width
          ctx.fillStyle = palette.inkMuted
          ctx.font = `500 ${h * 0.3}px Inter, sans-serif`
          ctx.fillText(sub, tw + h * 0.4, h * 0.56)
          if (fa) {
            ctx.fillStyle = palette.blue
            ctx.textAlign = 'right'
            ctx.direction = 'rtl'
            ctx.font = FA(h * 0.46)
            ctx.fillText(fa, w, h * 0.54)
          }
        }}
      />
    </group>
  )
}

/**
 * Glass curtain wall running along X at `z`, with optional door gaps.
 * Panes glow warm after dark.
 */
function GlassWall({ from, to, z, gaps = [], height = FACADE_H, glow = 0.55, frontage = false }: { from: number; to: number; z: number; gaps?: [number, number][]; height?: number; glow?: number; frontage?: boolean }) {
  const pane = useNightGlow('#ffd9a0', undefined, glow)
  useEffect(() => {
    pane.transparent = true
    pane.opacity = frontage ? 0.58 : 0.43
    pane.roughness = 0.08
    pane.depthWrite = false
    pane.color.set(frontage ? '#436574' : '#71b4ca')
    pane.metalness = frontage ? 0.32 : 0
  }, [pane, frontage])
  const frame = frontage ? '#a58b60' : '#607888'
  // Split the run into solid spans around the gaps.
  const spans = useMemo(() => {
    const out: [number, number][] = []
    let x = from
    for (const [a, b] of [...gaps].sort((m, n) => m[0] - n[0])) {
      if (a > x) out.push([x, a])
      x = b
    }
    if (x < to) out.push([x, to])
    return out
  }, [from, to, gaps])
  const mullions = useMemo(() => {
    const out: number[] = []
    for (const [a, b] of spans) for (let x = a; x <= b + 0.01; x += 3) out.push(x)
    for (const span of spans) out.push(span[1])
    return [...new Set(out.map((x) => Math.round(x * 100) / 100))]
  }, [spans])
  return (
    <group position={[0, 0, z]}>
      {spans.map(([a, b]) => (
        <group key={a}>
          <Block size={[b - a, 0.5, 0.3]} position={[(a + b) / 2, 0.25, 0]} color={frontage ? '#b5a091' : palette.shell} />
          <mesh position={[(a + b) / 2, 0.5 + (height - 0.5) / 2, 0]} material={pane}>
            <boxGeometry args={[b - a, height - 0.5, 0.05]} />
          </mesh>
          {frontage && [0.28, 0.54, 0.79].map((level) => (
            <Block key={level} size={[b - a, 0.045, 0.09]} position={[(a + b) / 2, height * level, 0.015]} color={frame} />
          ))}
        </group>
      ))}
      {mullions.map((x) => (
        <Block key={x} size={[frontage ? 0.065 : 0.12, height, 0.13]} position={[x, height / 2, 0]} color={frame} />
      ))}
      <Block size={[to - from + 0.4, 0.4, 0.5]} position={[(from + to) / 2, height + 0.2, 0]} />
      <Block size={[to - from + 0.42, 0.08, 0.52]} position={[(from + to) / 2, height + 0.02, 0]} color={frontage ? frame : palette.blue} />
    </group>
  )
}

/** Overhead gate sign; redraws once per simulated minute. */
function GateSign({ g }: { g: GateSpot }) {
  const minute = useHall((st) => Math.floor(st.stats.t / 60))
  const text = useMemo(() => {
    const daySec = (DAY_START + minute * 60) % 86400
    const f = upcoming(daySec, 12, 0).find((k) => k.stand === g.stand)
    if (!f) return { flight: '', status: '' }
    return { flight: `${f.code}  ${f.dest}  ${hhmm(f.dep)}`, status: flightStatus(f, daySec) }
  }, [minute, g.stand])
  const tone = text.status === 'Boarding' ? palette.ok : text.status === 'Final call' ? palette.fault : text.status === 'Gate open' ? palette.yellow : palette.inkFaint
  return (
    <group position={[g.hx + 0.5, 0, -10.9]}>
      {[-1, 1].map((s) => (
        <Rod key={s} radius={0.05} length={3.2} position={[s * 3.2, 1.6, 0]} color={palette.steel} />
      ))}
      <Block size={[7, 0.7, 0.14]} position={[0, 3.45, 0]} color={palette.graphite} />
      <Print
        width={6.8}
        height={0.6}
        position={[0, 3.45, 0.072]}
        emissive
        deps={[text.flight, text.status]}
        draw={(ctx, w, h) => {
          ctx.fillStyle = '#121828'
          ctx.fillRect(0, 0, w, h)
          ctx.fillStyle = palette.blue
          ctx.fillRect(0, 0, h * 1.5, h)
          ctx.textBaseline = 'middle'
          ctx.fillStyle = '#fff'
          ctx.font = `800 ${h * 0.56}px Inter, sans-serif`
          ctx.textAlign = 'center'
          ctx.fillText(g.id, h * 0.75, h * 0.54)
          ctx.textAlign = 'left'
          ctx.font = `600 ${h * 0.4}px Inter, sans-serif`
          ctx.fillText(text.flight, h * 1.8, h * 0.54)
          ctx.fillStyle = tone
          ctx.font = `700 ${h * 0.4}px Inter, sans-serif`
          ctx.textAlign = 'right'
          ctx.fillText(text.status, w - h * 0.3, h * 0.54)
        }}
      />
    </group>
  )
}

function Holdroom({ g }: { g: GateSpot }) {
  useHall((st) => st.version)
  const sim = useHall((st) => st.sim)
  const gate = sim.gates[g.stand]
  const design = useHall((st) => st.params.design)
  const { ref, selected, hovered, handlers } = useSelectable('gate', g.stand)
  return (
    <group>
      <group ref={ref} {...handlers}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[g.hx, 0.003, -13.75]} receiveShadow>
          <planeGeometry args={[18, 6]} />
          <meshStandardMaterial color={selected ? '#e3eafd' : '#edf1fa'} roughness={0.9} />
        </mesh>
        {g.rows.map((r) => (
          <group key={r.at.join()} position={[r.at[0], 0, r.at[1]]} rotation={[0, Math.PI, 0]}>
            <SeatingRow />
          </group>
        ))}
        <group position={[g.podium[0], 0, g.podium[1]]}>
          <GatePodium boarding={gate.queue.length > 0 || gate.scanning !== null} />
        </group>
        {design === 'proposed' && (
          <group position={[g.hx - 2, 0, -15.75]}>
            <EGate open={gate.scanning !== null} />
          </group>
        )}
        {(selected || hovered) && (
          <group position={[g.hx, 0, -13.75]}>
            <Brackets w={18.4} d={6.4} color={selected ? palette.blue : '#a9bcf6'} />
          </group>
        )}
      </group>
      <GateSign g={g} />
      {/* boarding door in the façade */}
      <Block size={[1.6, 2.4, 0.1]} position={[g.hx, 1.2, CONC.minZ + 0.05]} color={palette.blue} />
      <mesh position={[g.hx, 1.15, CONC.minZ + 0.12]} material={glass}>
        <boxGeometry args={[1.3, 2.2, 0.03]} />
      </mesh>
    </group>
  )
}

function Cafe() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[13.4, 0.003, -13.9]} material={surface('#efe6da')} receiveShadow>
        <planeGeometry args={[11.2, 5.4]} />
      </mesh>
      <group position={[CAFE.counter[0], 0, CAFE.counter[1]]}>
        <CafeCounter />
      </group>
      {CAFE.tables.map(([x, z]) => (
        <group key={`${x}:${z}`} position={[x, 0, z]}>
          <CafeTable />
        </group>
      ))}
      <group position={[18.6, 0, -11.6]}>
        <PalmPlanter height={2.2} />
      </group>
    </group>
  )
}

function PrayerRoom() {
  const { minX, maxX, minZ, maxZ, door } = PRAYER
  const w = maxX - minX
  const d = maxZ - minZ
  return (
    <group>
      <group position={[(minX + maxX) / 2, 0, (minZ + maxZ) / 2]}>
        <PrayerRugs width={w - 0.4} depth={d - 0.4} />
      </group>
      <Wall from={[minX, minZ]} to={[minX, maxZ]} h={1.1} />
      <Wall from={[maxX, minZ]} to={[maxX, maxZ]} h={1.1} />
      <Wall from={[minX, maxZ]} to={[door[0] - 1.1, maxZ]} h={1.1} />
      <Wall from={[door[0] + 1.1, maxZ]} to={[maxX, maxZ]} h={1.1} />
      {/* shoe racks by the door */}
      {[-1, 1].map((s) => (
        <group key={s} position={[door[0] + s * 2.4, 0, maxZ - 0.5]}>
          <Block size={[1.6, 0.8, 0.4]} position={[0, 0.4, 0]} color="#8d6e4c" />
          <Block size={[1.5, 0.04, 0.36]} position={[0, 0.42, 0.01]} color={palette.panel} />
        </group>
      ))}
      <group position={[door[0], 0, maxZ + 0.2]}>
        <Rod radius={0.04} length={2.4} position={[-1.3, 1.2, 0]} color={palette.steel} />
        <Block size={[2.2, 0.44, 0.08]} position={[-0.3, 2.4, 0]} color={palette.carpet} />
        <Print
          width={2.1}
          height={0.38}
          position={[-0.3, 2.4, 0.045]}
          draw={(ctx, cw, ch) => {
            ctx.fillStyle = palette.carpet
            ctx.fillRect(0, 0, cw, ch)
            ctx.fillStyle = '#fff'
            ctx.textBaseline = 'middle'
            ctx.font = `600 ${ch * 0.42}px Inter, sans-serif`
            ctx.fillText('Prayer room', ch * 0.3, ch * 0.55)
            ctx.textAlign = 'right'
            ctx.font = FA(ch * 0.5)
            ctx.fillText('نمازخانه', cw - ch * 0.3, ch * 0.55)
          }}
        />
      </group>
    </group>
  )
}

/** Departures forecourt: stone plaza, the tree-column canopy, landscaping, curb and road. */
function Forecourt() {
  const layers = useHall((st) => st.layers)
  const palms: [number, number][] = [
    [-37, 16.1],
    [-29, 16.1],
    [-23, 16.1],
    [-17, 16.1],
    [18.5, 16.1],
    [20.5, 12.4],
  ]
  const flowers: [number, number][] = [
    [-35, 16.25],
    [-26, 16.25],
    [-20, 16.25],
    [-14, 16.25],
    [16.2, 16.25],
    [-38.2, 12.4],
  ]
  const signs: [number, number][] = [
    [-32, 12.6],
    [-20, 12.6],
    [-8, 12.6],
    [16, 12.6],
  ]
  // Lamps only beyond the canopy ends, so the frontage stays unobstructed from the street.
  const lamps = useMemo(() => Array.from({ length: 15 }, (_, i) => -100 + i * 15).filter((x) => (x < CANOPY.x0 - 20 || x > CANOPY.x1 + 26) && (x < PARK.minX - 2 || x > PARK.maxX + 2)), [])
  const curb = useMemo(() => Array.from({ length: Math.floor((PLAZA.maxX - PLAZA.minX) / 3) }, (_, i) => PLAZA.minX + 1.5 + i * 3), [])
  return (
    <group>
      {/* plaza, curb and road */}
      <Block size={[PLAZA.maxX - PLAZA.minX, 0.2, PLAZA.maxZ - PLAZA.minZ]} radius={0.04} position={[(PLAZA.minX + PLAZA.maxX) / 2, -0.1, (PLAZA.minZ + PLAZA.maxZ) / 2]} color={palette.stone} />
      <TerminalFloor bounds={PLAZA} kind="forecourt" />
      <Block size={[PLAZA.maxX - PLAZA.minX, 0.22, 0.3]} radius={0.04} position={[(PLAZA.minX + PLAZA.maxX) / 2, -0.09, CURB_Z - 0.15]} color={palette.panel} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, (ROAD.minZ + ROAD.maxZ) / 2]} material={surface('#657283')} receiveShadow>
        <planeGeometry args={[ROAD.maxX - ROAD.minX, ROAD.maxZ - ROAD.minZ]} />
      </mesh>
      <group position={[0, -0.19, 0]}>
        {Array.from({ length: 40 }, (_, i) => (
          <Line key={`a${i}`} from={[ROAD.minX + i * 6, (DROP_Z + THROUGH_Z[0]) / 2]} to={[ROAD.minX + 3 + i * 6, (DROP_Z + THROUGH_Z[0]) / 2]} width={0.12} />
        ))}
        {Array.from({ length: 40 }, (_, i) => (
          <Line key={`b${i}`} from={[ROAD.minX + i * 6, (THROUGH_Z[0] + THROUGH_Z[1]) / 2]} to={[ROAD.minX + 3 + i * 6, (THROUGH_Z[0] + THROUGH_Z[1]) / 2]} width={0.12} />
        ))}
        <Line from={[ROAD.minX, ROAD.maxZ - 0.4]} to={[ROAD.maxX, ROAD.maxZ - 0.4]} width={0.14} />
        {/* zebra crossing at the main doors */}
        {Array.from({ length: 6 }, (_, i) => (
          <Line key={`z${i}`} from={[DOOR[0] - 2 + i * 0.8, CURB_Z + 0.3]} to={[DOOR[0] - 2 + i * 0.8, ROAD.maxZ - 0.8]} width={0.45} />
        ))}
        {/* drop-off bay markings */}
        {BAYS.map((x) => (
          <Line key={x} from={[x - 2.6, DROP_Z - 1.2]} to={[x + 2.6, DROP_Z - 1.2]} width={0.1} color={palette.yellow} />
        ))}
      </group>
      {curb.map((x) => (
        <group key={x} position={[x, 0, CURB_Z - 0.38]}>
          <CurbLight />
        </group>
      ))}
      {lamps.map((x) => (
        <group key={x} position={[x, -0.2, ROAD.maxZ + 0.8]}>
          <StreetLamp />
        </group>
      ))}

      {/* canopy: columns always; ribs and roof only with walls up (they would hide the hall below) */}
      {layers.columns &&
        CANOPY_COLUMNS.map(([x, z]) => (
          <group key={`${x}:${z}`} position={[x, 0, z]}>
            <TreeColumn ribs={layers.roof} edge={z < (CANOPY.z0 + CANOPY.z1) / 2 ? -1 : 1} />
          </group>
        ))}
      {layers.roof && <CanopyRoof x0={CANOPY.x0} x1={CANOPY.x1} z0={CANOPY.z0} z1={CANOPY.z1} columns={CANOPY_COLUMNS} />}
      <LightPools spots={BAYS.concat(PICKUP_BAYS).map((x): [number, number] => [x, DROP_Z])} radius={6.2} color="#ffdda5" strength={0.3} y={-0.16} />
      <LightPools spots={CANOPY_COLUMNS} radius={3.2} color="#ffd9a8" strength={0.3} y={0.02} />

      {palms.map(([x, z]) => (
        <group key={`${x}:${z}`} position={[x, 0, z]}>
          <PalmPlanter />
        </group>
      ))}
      {flowers.map(([x, z], i) => (
        <group key={`${x}:${z}`} position={[x, 0, z]}>
          <FlowerBox length={1.4} seed={i + 1} />
        </group>
      ))}
      {signs.map(([x, z], i) => (
        <group key={`${x}:${z}`} position={[x, 0, z]}>
          <Lightbox variant={i} />
        </group>
      ))}
      {[
        [-26, 13.4],
        [-14, 13.4],
        [19.2, 14.6],
      ].map(([x, z]) => (
        <group key={`${x}:${z}`} position={[x, 0, z]}>
          <Bench />
        </group>
      ))}

      {/* arrivals curb: pick-up bays, taxi rank queue, car park path */}
      <group position={[0, -0.19, 0]}>
        {PICKUP_BAYS.map((x) => (
          <Line key={x} from={[x - 2.6, DROP_Z - 1.2]} to={[x + 2.6, DROP_Z - 1.2]} width={0.1} color={palette.blue} />
        ))}
        {Array.from({ length: 6 }, (_, i) => (
          <Line key={`r${i}`} from={[rankX(i) - 2.5, DROP_Z - 1.2]} to={[rankX(i) + 2.5, DROP_Z - 1.2]} width={0.1} color={palette.yellow} />
        ))}
      </group>
      <group position={[(PICKUP_BAYS[0] + PICKUP_BAYS[1]) / 2, 0, CURB_Z - 0.5]}>
        <CurbSign label="Pick-up" fa="سوار شدن" color={palette.blue} ink="#fff" />
      </group>
      <group position={[rankX(0) - 1.6, 0, CURB_Z - 0.45]}>
        <CurbSign label="TAXI" fa="تاکسی" />
      </group>
      {/* taxi queue: two lanes on the curb, rails between and behind */}
      <group position={[36.2, 0, 15.7]}>
        <BarrierRail length={8.4} height={0.95} glazed={false} />
      </group>
      <group position={[35.0, 0, 14.7]}>
        <BarrierRail length={9.0} height={0.95} glazed={false} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[40.1, 0.004, 15.45]} material={surface('#e2dccd')} receiveShadow>
        <planeGeometry args={[10.4, 2.0]} />
      </mesh>
      <group position={[CAR_PARK[0] - 0.4, 0, CAR_PARK[1] - 1.9]}>
        <CurbSign label="Overflow" fa="پارکینگ" glyph="P" color={palette.blue} ink="#fff" />
      </group>
      {[
        [ARR.minX + 2.2, 9.4],
        [ARR.maxX - 2.4, 9.4],
      ].map(([x, z]) => (
        <group key={x} position={[x, 0, z]}>
          <PalmPlanter height={2.4} />
        </group>
      ))}
    </group>
  )
}

function VehicleView({ v }: { v: Vehicle }) {
  const ref = useRef<THREE.Group>(null)
  const sim = useHall((st) => st.sim)
  useFrame(() => {
    const g = ref.current
    if (!g) return
    const pose = vehiclePose(v, sim.t)
    g.visible = !!pose
    if (pose) {
      g.position.set(pose.x, -0.2, pose.z)
      g.rotation.y = pose.yaw
    }
  })
  return (
    <group ref={ref} visible={false}>
      <Car taxi={v.kind === 'taxi'} color={v.color} />
    </group>
  )
}

function Traffic() {
  useHall((st) => st.version)
  const sim = useHall((st) => st.sim)
  return (
    <>
      {sim.vehicles.map((v) => (
        <VehicleView key={`${sim.runId}:${v.id}`} v={v} />
      ))}
    </>
  )
}

function Building() {
  const walls = useHall((st) => st.layers.walls)
  const roof = useHall((st) => st.layers.roof)
  const design = useHall((st) => st.params.design)
  const doorHalf = 1.0
  const exitHalf = 1.1
  const { maxZ, minZ, maxX } = HALL
  const minX = SEC.minX

  const indoorPools = useMemo(() => {
    const out: [number, number][] = []
    for (let x = minX + 3; x < maxX; x += 6) for (let z = minZ + 3; z < maxZ; z += 5.5) out.push([x, z])
    for (let x = CONC.minX + 3; x < CONC.maxX; x += 6) for (const z of [-9.4, -14.2]) out.push([x, z])
    return out
  }, [minX, maxX, minZ, maxZ])

  return (
    <group>
      <Block size={[maxX - minX + 0.6, 0.2, maxZ - minZ + 0.6]} radius={0.05} position={[(minX + maxX) / 2, -0.1, (minZ + maxZ) / 2]} color={palette.slab} />
      <TerminalFloor bounds={HALL} kind="granite" />
      <Block size={[CONC.maxX - CONC.minX + 0.6, 0.2, CONC.maxZ - CONC.minZ + 0.3]} radius={0.05} position={[(CONC.minX + CONC.maxX) / 2, -0.1, (CONC.minZ + CONC.maxZ) / 2 - 0.15]} color={palette.slab} />
      {/* concourse walkway strip */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(CONC.minX + CONC.maxX) / 2, 0.002, -9.4]} material={surface('#e6ecfa')} receiveShadow>
        <planeGeometry args={[CONC.maxX - CONC.minX - 0.4, 2.6]} />
      </mesh>
      <group position={[(SHOP.minX + SHOP.maxX) / 2, 0, (SHOP.minZ + SHOP.maxZ) / 2]}>
        <ShopFront width={SHOP.maxX - SHOP.minX} depth={SHOP.maxZ - SHOP.minZ} name="Duty Free" sub="Fragrance · Treats · Travel" />
      </group>
      <group position={[REBOOK.desk[0], 0, REBOOK.desk[1]]}>
        <ServiceDesk label="Rebooking" />
      </group>
      {gateSpots.map((g) => (
        <Holdroom key={g.id} g={g} />
      ))}
      <Cafe />
      <group position={[LIFT_AT[0], 0, LIFT_AT[1]]}>
        <Lift />
      </group>
      <PrayerRoom />

      {/* floor zones */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[queueOrigin[0], 0.002, queueOrigin[1]]} material={surface('#e6ecfa')} receiveShadow>
        <planeGeometry args={[queueSpec.length + 1.6, queueSpec.lanes * queueSpec.gap + 0.8]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[secQueueOrigin[0], 0.002, secQueueOrigin[1]]} material={surface('#e6ecfa')} receiveShadow>
        <planeGeometry args={[secQueueSpec.length + 1.6, secQueueSpec.lanes * secQueueSpec.gap + 0.8]} />
      </mesh>
      {Array.from({ length: 22 }, (_, i) => (
        <Line key={i} from={[-7.6 + i * 0.68, -2.0]} to={[-7.3 + i * 0.68, -2.0]} width={0.07} color={palette.yellow} />
      ))}
      {/* security: "wait here" line in front of the lanes */}
      {Array.from({ length: 18 }, (_, i) => (
        <Line key={i} from={[-21.0, -6.2 + i * 0.7]} to={[-21.0, -5.9 + i * 0.7]} width={0.07} color={palette.yellow} />
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[DOOR[0], 0.003, DOOR[1] - 1]} material={surface('#a3abbd', 'rubber')}>
        <planeGeometry args={[2.0, 1.4]} />
      </mesh>

      {/* walls */}
      {walls === 'full' ? (
        // Full-height glazed frontage under the canopy, as at MHD.
        <GlassWall from={minX} to={maxX} z={maxZ} gaps={[[DOOR[0] - doorHalf - 0.5, DOOR[0] + doorHalf + 0.5]]} height={CANOPY_Y - 0.15} frontage />
      ) : walls === 'low' ? (
        <>
          <Wall from={[minX, maxZ]} to={[DOOR[0] - doorHalf - 0.22, maxZ]} />
          <Wall from={[DOOR[0] + doorHalf + 0.22, maxZ]} to={[maxX, maxZ]} />
        </>
      ) : (
        // Walls down: only a footprint line marks the frontage.
        <Line from={[minX, maxZ]} to={[maxX, maxZ]} width={0.18} color={palette.panel} y={0.01} />
      )}
      <Wall from={[maxX, minZ]} to={[maxX, maxZ]} />
      <Wall from={[HALL.minX, maxZ]} to={[HALL.minX, EXIT[1] + exitHalf + 0.22]} />
      <Wall from={[HALL.minX, EXIT[1] - exitHalf - 0.22]} to={[HALL.minX, minZ]} />
      <Wall from={[minX, maxZ]} to={[minX, minZ]} />
      {/* landside / airside partition, open at the security exit */}
      {/* walls facing the camera are cut away to rail height, as in a dollhouse view */}
      {walls !== 'off' && <GlassWall from={minX} to={maxX} z={minZ} gaps={[[SEC_EXIT[0] - 1.3, SEC_EXIT[0] + 1.3]]} height={walls === 'full' ? 3.4 : 1.3} glow={0.3} />}
      {/* concourse: apron façade, landside façade past the hall, end walls */}
      <GlassWall from={CONC.minX} to={CONC.maxX} z={CONC.minZ} />
      {walls !== 'off' && <GlassWall from={maxX} to={CONC.maxX} z={CONC.maxZ} gaps={[[ARR_ENTRY[0] - 1.4, ARR_ENTRY[0] + 1.4]]} height={walls === 'full' ? FACADE_H : 1.3} />}
      <Wall from={[CONC.minX, CONC.minZ]} to={[CONC.minX, CONC.maxZ]} h={FACADE_H} />
      <Wall from={[CONC.maxX, CONC.minZ]} to={[CONC.maxX, CONC.maxZ]} h={FACADE_H} />

      {walls !== 'off' && (
        <>
          <Portal at={DOOR} yaw={0} width={2 * doorHalf + 0.6} label="Departures" fa="خروجی پروازها" />
          {[-1, 1].map((s) => (
            <mesh key={s} position={[DOOR[0] + s * (doorHalf + 0.7), 1.15, DOOR[1] - 0.2]} material={glass}>
              <boxGeometry args={[1.2, 2.2, 0.04]} />
            </mesh>
          ))}
        </>
      )}
      {(roof || walls === 'full') && <DeparturesSign x={DOOR[0]} z={roof ? CANOPY.z1 + 0.8 : maxZ + 0.22} roof={roof} />}
      <Portal at={EXIT} yaw={Math.PI / 2} width={2 * exitHalf + 0.4} label="Security" fa="بازرسی" />
      {walls !== 'off' && <Portal at={[SEC_EXIT[0], SEC_EXIT[1] + 0.2]} yaw={0} width={2.8} label="Gates A1–A3" fa="گیت‌ها" />}

      <Fascia x={0} z={-6.6} width={design === 'proposed' ? 12 : 10} title="Check-in" sub={design === 'proposed' ? 'Counters 11 – 14 · Bag drop 15 – 17' : 'Counters 11 – 15'} fa="پذیرش" />
      <CheckInBackdrop width={design === 'proposed' ? 22 : 17} x={0} z={-7.25} />
      <Fascia x={-25} z={-6.6} width={9} title="Security" sub={design === 'proposed' ? 'Smart lanes 1 – 4' : 'Lanes 1 – 3'} fa="بازرسی" />

      {/* decor */}
      <group position={[-9.6, 0, 2.6]}>
        <SeatingRow state="occupied" />
      </group>
      <group position={[-6.4, 0, 2.6]}>
        <SeatingRow />
      </group>
      {[
        [-12, 7],
        [12, 7],
        [12, -6.4],
        [-14.2, 7],
        [-31.8, 7],
        [-31.8, -6.4],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <Planter />
        </group>
      ))}

      <LightPools spots={indoorPools} radius={4.6} color="#ffdfb4" strength={0.42} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Arrivals hall                                                       */
/* ------------------------------------------------------------------ */

function ArrivalsHall() {
  const walls = useHall((st) => st.layers.walls)
  const { minX, maxX, minZ, maxZ } = ARR
  const doorHalf = 1.5
  const pools = useMemo(() => {
    const out: [number, number][] = []
    for (let x = minX + 3; x < maxX; x += 6) for (let z = minZ + 3; z < maxZ; z += 5) out.push([x, z])
    return out
  }, [minX, maxX, minZ, maxZ])
  return (
    <group>
      <Block size={[maxX - minX + 0.6, 0.2, maxZ - minZ + 0.6]} radius={0.05} position={[(minX + maxX) / 2, -0.1, (minZ + maxZ) / 2]} color={palette.slab} />
      {/* greeters hall floor is landside stone, like the plaza */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(minX + maxX) / 2, 0.002, (PARTITION_Z + maxZ) / 2]} material={surface('#f1ede4')} receiveShadow>
        <planeGeometry args={[maxX - minX, maxZ - PARTITION_Z]} />
      </mesh>
      {/* walking axis: concourse door → customs */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ARR_AXIS, 0.003, (minZ + PARTITION_Z) / 2]} material={surface('#e6ecfa')} receiveShadow>
        <planeGeometry args={[2.4, PARTITION_Z - minZ]} />
      </mesh>

      {/* side walls (cut to rail height, like the halls) */}
      <Wall from={[minX, minZ]} to={[minX, maxZ]} />
      <Wall from={[maxX, minZ]} to={[maxX, maxZ]} />

      {/* customs partition with sliding exit doors */}
      {walls === 'off' ? (
        <Line from={[minX, PARTITION_Z]} to={[maxX, PARTITION_Z]} width={0.14} color={palette.panel} y={0.01} />
      ) : (
        <>
          <GlassWall from={minX} to={maxX} z={PARTITION_Z} gaps={[[ARR_AXIS - 1.6, ARR_AXIS + 1.6]]} height={walls === 'full' ? 2.9 : 1.3} glow={0.25} />
          <group position={[ARR_AXIS, 0, PARTITION_Z]}>
            <SlidingDoors width={2.8} />
          </group>
        </>
      )}
      <Fascia x={ARR_AXIS} z={PARTITION_Z + 0.35} width={7} title="Exit" sub="Nothing to declare" fa="خروج" />
      <Fascia x={ARR_AXIS} z={minZ + 0.6} width={9} title="Baggage claim" sub="Belts 1 – 2" fa="تحویل بار" />

      {/* greeter rails either side of the exit corridor */}
      {[RAIL.x0, RAIL.x1].map((x) => (
        <group key={x} position={[x, 0, RAIL.z0]} rotation={[0, -Math.PI / 2, 0]}>
          <BarrierRail length={RAIL.z1 - RAIL.z0} />
        </group>
      ))}

      {/* front façade */}
      {walls === 'full' ? (
        <GlassWall from={minX} to={maxX} z={maxZ} gaps={[[ARR_DOOR[0] - doorHalf - 0.3, ARR_DOOR[0] + doorHalf + 0.3]]} />
      ) : walls === 'low' ? (
        <>
          <Wall from={[minX, maxZ]} to={[ARR_DOOR[0] - doorHalf - 0.22, maxZ]} />
          <Wall from={[ARR_DOOR[0] + doorHalf + 0.22, maxZ]} to={[maxX, maxZ]} />
        </>
      ) : (
        <Line from={[minX, maxZ]} to={[maxX, maxZ]} width={0.18} color={palette.panel} y={0.01} />
      )}
      {walls !== 'off' && (
        <>
          <Portal at={ARR_DOOR} yaw={0} width={2 * doorHalf + 0.4} label="Arrivals" fa="ورودی" />
          <Portal at={[ARR_ENTRY[0], ARR_ENTRY[1] + 0.2]} yaw={0} width={2.6} label="Baggage claim" fa="تحویل بار" />
        </>
      )}

      {/* decor */}
      {[
        [minX + 0.9, minZ + 0.9],
        [maxX - 0.9, minZ + 0.9],
        [minX + 0.9, PARTITION_Z - 0.8],
        [maxX - 0.9, PARTITION_Z - 0.8],
      ].map(([x, z]) => (
        <group key={`${x}:${z}`} position={[x, 0, z]}>
          <Planter />
        </group>
      ))}
      {[19.2, 22.4].map((x) => (
        <group key={x} position={[x, 0, 4.4]}>
          <SeatingRow state={x < 20 ? 'occupied' : 'empty'} />
        </group>
      ))}
      <group position={[maxX - 1.6, 0, 4.0]}>
        <PalmPlanter height={2.2} />
      </group>
      <group position={[minX + 1.4, 0, 7.0]}>
        <Lightbox variant={1} />
      </group>
      <LightPools spots={pools} radius={3.2} color="#ffd9a8" strength={0.22} />
    </group>
  )
}

function CarouselView({ index }: { index: number }) {
  useHall((st) => st.version)
  const sim = useHall((st) => st.sim)
  const c: Carousel = sim.carousels[index]
  const { ref, selected, hovered, handlers } = useSelectable('carousel', index)
  const running = c.belt.length > 0 || c.spots.some((v) => v !== null)
  const [x, z] = c.spot.at
  // Bags come up at the end away from the walking axis.
  const yaw = x < ARR_AXIS ? 0 : Math.PI
  return (
    <group ref={ref} position={[x, 0, z]} {...handlers}>
      <group rotation={[0, yaw, 0]}>
        <BaggageCarousel state={running ? 'running' : 'idle'} number={c.spot.number} flight={c.flight ?? ''} from={c.from} />
      </group>
      {(selected || hovered) && <Brackets w={10.6} d={5.0} color={selected ? palette.blue : '#a9bcf6'} />}
      {(selected || hovered) && <Chip y={3.75} code={`Belt ${c.spot.number}`} text={c.flight ? `${c.flight} · ${c.belt.length} on belt` : 'Idle'} solid={selected} />}
    </group>
  )
}

/** Bags riding a carousel; positions come from the belt every frame. */
function CarouselBags({ index }: { index: number }) {
  useHall((st) => st.version)
  const sim = useHall((st) => st.sim)
  const ids = sim.carousels[index].belt
  const refs = useRef(new Map<number, THREE.Group>())
  useFrame(() => {
    for (const b of sim.bagPoses(index)) {
      const g = refs.current.get(b.id)
      if (!g) continue
      g.position.set(b.x, CAROUSEL_TOP, b.z)
      g.rotation.y = b.yaw + Math.PI / 2
    }
  })
  return (
    <>
      {ids.map((id) => (
        <group
          key={`${sim.runId}:${id}`}
          ref={(g) => {
            if (g) refs.current.set(id, g)
            else refs.current.delete(id)
          }}
        >
          <Suitcase color={sim.bags.get(id)?.color} />
        </group>
      ))}
    </>
  )
}

function Carousels() {
  const sim = useHall((st) => st.sim)
  return (
    <>
      {sim.carousels.map((c, i) => (
        <group key={`${sim.runId}:${c.spot.id}`}>
          <CarouselView index={i} />
          <CarouselBags index={i} />
        </group>
      ))}
    </>
  )
}

function TaxiView({ x }: { x: Taxi }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    const g = ref.current
    if (!g) return
    g.position.set(x.x, -0.2, x.z)
    g.rotation.y = x.yaw
  })
  return (
    <group ref={ref} position={[x.x, -0.2, x.z]} rotation={[0, x.yaw, 0]}>
      <Car taxi color={palette.yellow} />
    </group>
  )
}

function Taxis() {
  useHall((st) => st.version)
  const sim = useHall((st) => st.sim)
  return (
    <>
      {sim.taxis.map((x) => (
        <TaxiView key={`${sim.runId}:${x.id}`} x={x} />
      ))}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* P1 car park                                                         */
/* ------------------------------------------------------------------ */

/** Cars rise from the road (y −0.2) onto the car park deck (y 0) through the barrier throat. */
const groundY = (z: number) => -0.2 + 0.2 * Math.min(1, Math.max(0, (z - 29) / 1.2))

function CarPark() {
  useHall((st) => st.version)
  const sim = useHall((st) => st.sim)
  const lot = sim.lot
  const free = lot.capacity - lot.occupied()
  const w = PARK.maxX - PARK.minX
  const d = PARK.maxZ - PARK.minZ
  const near = (x: number, z: number) => () => lot.cars.some((c) => c.route && Math.abs(c.x - x) < 2.6 && Math.abs(c.z - z) < 3.2)
  const rows = useMemo(() => [...new Set(stalls.map((s) => s.z))], [])
  return (
    <group>
      <Block size={[w, 0.2, d]} radius={0.04} position={[(PARK.minX + PARK.maxX) / 2, -0.1, (PARK.minZ + PARK.maxZ) / 2]} color="#94a1ac" />
      {/* bays: separators and back lines */}
      {stalls.map((s) => (
        <Line key={s.index} from={[s.x + STALL_SIZE.w / 2, s.z - STALL_SIZE.d / 2]} to={[s.x + STALL_SIZE.w / 2, s.z + STALL_SIZE.d / 2]} width={0.08} />
      ))}
      {rows.map((z) => (
        <group key={z}>
          <Line from={[21.75, z - STALL_SIZE.d / 2]} to={[21.75, z + STALL_SIZE.d / 2]} width={0.08} />
          <Line from={[28, z - STALL_SIZE.d / 2]} to={[28, z + STALL_SIZE.d / 2]} width={0.08} />
        </group>
      ))}
      {/* one-way arrows along the aisles and lanes */}
      {AISLES.flatMap((z) => [76, 56, 36].map((x) => [x, z])).map(([x, z]) => (
        <Print
          key={`${x}:${z}`}
          width={2.4}
          height={1.2}
          position={[x, 0.006, z]}
          rotation={[-Math.PI / 2, 0, 0]}
          draw={(ctx, cw, ch) => {
            // Keep the arrow legible against the deck.
            ctx.fillStyle = '#94a1ac'
            ctx.fillRect(0, 0, cw, ch)
            ctx.fillStyle = '#ffffff'
            ctx.beginPath()
            ctx.moveTo(cw * 0.06, ch / 2)
            ctx.lineTo(cw * 0.36, ch * 0.12)
            ctx.lineTo(cw * 0.36, ch * 0.36)
            ctx.lineTo(cw * 0.94, ch * 0.36)
            ctx.lineTo(cw * 0.94, ch * 0.64)
            ctx.lineTo(cw * 0.36, ch * 0.64)
            ctx.lineTo(cw * 0.36, ch * 0.88)
            ctx.closePath()
            ctx.fill()
          }}
        />
      ))}
      {/* pedestrian spine and the zebra crossing to the plaza */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[SPINE_X, 0.005, (PARK.minZ + PARK.maxZ) / 2]} material={surface('#cfe9d9')} receiveShadow>
        <planeGeometry args={[1.8, d]} />
      </mesh>
      <group position={[0, -0.19, 0]}>
        {Array.from({ length: 5 }, (_, i) => (
          <Line key={i} from={[SPINE_X - 1.6 + i * 0.8, CURB_Z + 0.3]} to={[SPINE_X - 1.6 + i * 0.8, ROAD.maxZ - 0.2]} width={0.45} />
        ))}
      </group>
      {/* edge planting */}
      {[PARK.maxZ - 0.6].map((z) => (
        <Block key={z} size={[w - 1, 0.5, 0.8]} position={[(PARK.minX + PARK.maxX) / 2, 0.25, z]} color={palette.palm} />
      ))}
      {[35, 55, 75].map((x) => (
        <group key={x} position={[x, 0, 49]}>
          <StreetLamp />
        </group>
      ))}
      <LightPools spots={[35, 55, 75].map((x): [number, number] => [x, 49])} radius={10} color="#fff1d6" strength={0.22} y={0.01} />
      {/* barriers, pay station and the live sign */}
      <group position={[EAST_LANE_X - 2.1, 0, BARRIER_Z]}>
        <BarrierGate open={near(EAST_LANE_X, BARRIER_Z)} label="Entry" />
      </group>
      <group position={[WEST_LANE_X - 2.1, 0, BARRIER_Z]}>
        <BarrierGate open={near(WEST_LANE_X, BARRIER_Z)} label="Exit" />
      </group>
      <group position={[SPINE_X + 1.6, 0, PARK.minZ + 1.2]}>
        <PayStation />
      </group>
      <group position={[EAST_LANE_X + 3.2, -0.2, ROAD.maxZ + 0.4]}>
        <ParkingSign free={free} capacity={lot.capacity} />
      </group>
      <group position={[SPINE_X - 2.2, 0, CURB_Z - 0.6]}>
        <CurbSign label="P1 Parking" fa="پارکینگ" glyph="P" color={palette.blue} ink="#fff" />
      </group>
    </group>
  )
}

const ParkCarView = memo(function ParkCarView({ c }: { c: ParkCar }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    const g = ref.current
    if (!g) return
    g.position.set(c.x, groundY(c.z), c.z)
    g.rotation.y = c.yaw
  })
  return (
    <group ref={ref} position={[c.x, groundY(c.z), c.z]} rotation={[0, c.yaw, 0]}>
      <Car color={c.color} />
    </group>
  )
})

function ParkCars() {
  useHall((st) => st.version)
  const sim = useHall((st) => st.sim)
  return (
    <>
      {sim.lot.cars.map((c) => (
        <ParkCarView key={`${sim.runId}:${c.id}`} c={c} />
      ))}
    </>
  )
}

/** Departures board fed by the schedule; redraws once per simulated minute. */
function LiveBoard() {
  const minute = useHall((s) => Math.floor(s.stats.t / 60))
  const rows = useMemo<BoardRow[]>(() => {
    const daySec = (DAY_START + minute * 60) % 86400
    return upcoming(daySec, 5).map((f) => ({ time: hhmm(f.dep), code: f.code, dest: f.dest, gate: f.gate, status: flightStatus(f, daySec) }))
  }, [minute])
  return (
    <group position={[-9.6, 0, 5.6]}>
      <FlightBoard rows={rows} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Apron                                                               */
/* ------------------------------------------------------------------ */

function Apron() {
  const masts: [number, number][] = [-32, 8, 48, 88].flatMap((x): [number, number][] => [
    [x, CONC.minZ - 12],
    [x, CONC.minZ - 40],
  ])
  const head = useNightGlow('#fff3dc', undefined, 2.2)
  const turn = (x: number): [number, number][] =>
    Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI + (i / 8) * (Math.PI / 2)
      return [x + 8 + 8 * Math.cos(a), TAXIWAY_Z + 8 + 8 * Math.sin(a)]
    })
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.22, 0]} material={surface(palette.ground)} receiveShadow>
        <planeGeometry args={[14000, 5000]} />
      </mesh>
      <Airfield />
      <ApronSurface />
      <group position={[0, -0.18, 0]}>
        <Line from={[APRON.minX, TAXIWAY_Z]} to={[APRON.maxX, TAXIWAY_Z]} width={0.3} color={palette.yellow} />
        {Array.from({ length: 37 }, (_, i) => (
          <Line key={i} from={[APRON.minX + 2 + i * 6.2, CONC.minZ - 2.4]} to={[APRON.minX + 5 + i * 6.2, CONC.minZ - 2.4]} width={0.18} />
        ))}
        {STAND_X.map((x, k) => (
          <group key={k}>
            <Line from={[x, TAXIWAY_Z + 8]} to={[x, NOSE_Z]} width={0.3} color={palette.yellow} />
            {turn(x)
              .slice(1)
              .map((p, i) => (
                <Line key={i} from={turn(x)[i]} to={p} width={0.3} color={palette.yellow} />
              ))}
            <Line from={[x - 2.5, NOSE_Z + 0.4]} to={[x + 2.5, NOSE_Z + 0.4]} width={0.4} color={palette.yellow} />
            <Line from={[x - 20, NOSE_Z - AIRCRAFT_LENGTH - 2]} to={[x + 20, NOSE_Z - AIRCRAFT_LENGTH - 2]} width={0.2} color={palette.fault} />
            <Print
              width={4}
              height={2}
              position={[x - 5.5, 0.01, NOSE_Z - 3]}
              rotation={[-Math.PI / 2, 0, 0]}
              draw={(ctx, w, h) => {
                ctx.clearRect(0, 0, w, h)
                ctx.fillStyle = palette.yellow
                ctx.font = `800 ${h * 0.8}px Inter, sans-serif`
                ctx.textBaseline = 'middle'
                ctx.fillText(`A${k + 1}`, 0, h * 0.55)
              }}
            />
          </group>
        ))}
      </group>
      {masts.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <Rod radius={0.25} length={16} position={[0, 8, 0]} color={palette.steel} />
          <Block size={[3.4, 0.3, 0.85]} position={[0, 16.2, 0]} color={palette.graphite} />
          <Block size={[0.8, 1.6, 0.8]} position={[0, 0.62, 0]} color={palette.yellow} />
          {[-1.2, -0.4, 0.4, 1.2].map(dx => (
            <Block key={dx} size={[0.67, 0.52, 0.34]} position={[dx, 16.3, 0.42]} rotation={[-0.55, 0, 0]} material={head} />
          ))}
          <mesh position={[0, 15.9, 0]} rotation={[Math.PI / 2, 0, 0]} material={head}>
            <planeGeometry args={[2.2, 0.6]} />
          </mesh>
        </group>
      ))}
      <LightPools spots={masts} radius={19} color="#fff1d6" strength={0.28} y={-0.16} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Airfield: MHD's two parallel runways, taxiways and control tower    */
/* ------------------------------------------------------------------ */

const flatGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
const lightGeo = new THREE.SphereGeometry(0.4, 8, 6)
const RUNWAY_COLOR = '#616d7c'

/** Many flat painted rectangles in one draw call: [x, z, length along X, width along Z]. */
function Marks({ items, y, color = palette.marking }: { items: [number, number, number, number][]; y: number; color?: string }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = new THREE.Matrix4()
    items.forEach(([x, z, l, w], i) => ref.current!.setMatrixAt(i, m.makeScale(l, 1, w).setPosition(x, y, z)))
    ref.current!.instanceMatrix.needsUpdate = true
  }, [items, y])
  return <instancedMesh ref={ref} args={[flatGeo, surface(color), items.length]} frustumCulled={false} receiveShadow />
}

function RunwayView({ r }: { r: Runway }) {
  const half = r.length / 2
  const marks = useMemo(() => {
    const out: [number, number, number, number][] = [
      [0, r.z - RUNWAY_W / 2 + 1, r.length, 0.9],
      [0, r.z + RUNWAY_W / 2 - 1, r.length, 0.9],
    ]
    for (let x = -half + 150; x <= half - 150; x += 60) out.push([x, r.z, 30, 0.9])
    for (const end of [-1, 1]) {
      // threshold "piano keys", touchdown zone bars and the aiming point
      for (const dz of [3, 6.5, 10, 13.5, 17, 20.5]) for (const side of [-1, 1]) out.push([end * (half - 22), r.z + side * dz, 30, 1.8])
      for (const d of [150, 300, 600]) for (const dz of [5, 7.5, 10]) for (const side of [-1, 1]) out.push([end * (half - d), r.z + side * dz, 22.5, 1.5])
      for (const side of [-1, 1]) out.push([end * (half - 400), r.z + side * 8, 50, 7])
    }
    return out
  }, [r, half])
  const lights = useRef<THREE.InstancedMesh>(null)
  const lamp = useNightGlow('#fff3dc', undefined, 3)
  const n = Math.floor(r.length / 60) + 1
  useEffect(() => {
    const m = new THREE.Matrix4()
    for (let i = 0; i < n; i++) for (const side of [0, 1]) lights.current!.setMatrixAt(i * 2 + side, m.makeTranslation(-half + i * 60, 0.1, r.z + (side ? 1 : -1) * (RUNWAY_W / 2 + 1.5)))
    lights.current!.instanceMatrix.needsUpdate = true
  }, [r, half, n])
  const designator = (text: string, end: number) => (
    <Print
      width={15}
      height={24}
      position={[end * (half - 62), -0.178, r.z]}
      rotation={[-Math.PI / 2, 0, (end * Math.PI) / 2]}
      draw={(ctx, w, h) => {
        ctx.fillStyle = RUNWAY_COLOR
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = '#ffffff'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.font = `700 ${h * 0.4}px Inter, sans-serif`
        ctx.fillText(text.slice(0, 2), w / 2, h * 0.27)
        ctx.fillText(text.slice(2), w / 2, h * 0.74)
      }}
    />
  )
  return (
    <group>
      <mesh geometry={flatGeo} position={[0, -0.2, r.z]} scale={[r.length + 120, 1, RUNWAY_W + 15]} material={surface(palette.asphalt)} receiveShadow />
      <mesh geometry={flatGeo} position={[0, -0.195, r.z]} scale={[r.length, 1, RUNWAY_W]} material={surface(RUNWAY_COLOR)} receiveShadow />
      <Marks items={marks} y={-0.185} />
      {designator(r.high, 1)}
      {designator(r.low, -1)}
      <instancedMesh ref={lights} args={[lightGeo, lamp, n * 2]} frustumCulled={false} />
    </group>
  )
}

/** Red mandatory sign at a runway holding position. */
function HoldSign({ at, text }: { at: [number, number]; text: string }) {
  return (
    <group position={[at[0], -0.19, at[1]]}>
      <Rod radius={0.08} length={0.9} position={[-1.2, 0.45, 0]} />
      <Rod radius={0.08} length={0.9} position={[1.2, 0.45, 0]} />
      <Block size={[4.4, 1.3, 0.25]} radius={0.06} position={[0, 1.5, 0]} color={palette.fault} />
      <Print
        width={4.2}
        height={1.1}
        position={[0, 1.5, 0.13]}
        emissive
        draw={(ctx, w, h) => {
          ctx.fillStyle = '#c8232c'
          ctx.fillRect(0, 0, w, h)
          ctx.fillStyle = '#ffffff'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.font = `800 ${h * 0.62}px Inter, sans-serif`
          ctx.fillText(text, w / 2, h * 0.54)
        }}
      />
    </group>
  )
}

function Airfield() {
  const near = RUNWAYS[0]
  const name = `${near.low}-${near.high}`
  return (
    <group>
      {RUNWAYS.map((r) => (
        <RunwayView key={r.low} r={r} />
      ))}
      {/* parallel taxiway and the two connectors to the near runway */}
      <mesh geometry={flatGeo} position={[(LINEUP_X + EXIT_X) / 2, -0.198, TAXIWAY_Z]} scale={[EXIT_X - LINEUP_X + 50, 1, 25]} material={surface(palette.asphalt)} receiveShadow />
      {[EXIT_X, LINEUP_X].map((x) => (
        <mesh key={x} geometry={flatGeo} position={[x, -0.198, (near.z + TAXIWAY_Z) / 2]} scale={[25, 1, TAXIWAY_Z - near.z]} material={surface(palette.asphalt)} receiveShadow />
      ))}
      <group position={[0, -0.18, 0]}>
        <Line from={[APRON.maxX, TAXIWAY_Z]} to={[EXIT_X - 30, TAXIWAY_Z]} width={0.3} color={palette.yellow} />
        <Line from={[LINEUP_X + 30, TAXIWAY_Z]} to={[APRON.minX, TAXIWAY_Z]} width={0.3} color={palette.yellow} />
        {TAXI_LINES.flatMap((pts, k) => pts.slice(1).map((p, i) => <Line key={`${k}:${i}`} from={pts[i]} to={p} width={0.3} color={palette.yellow} />))}
        {/* holding position bars */}
        {[EXIT_X, LINEUP_X].map((x) => (
          <Line key={x} from={[x - 12, near.z + 62]} to={[x + 12, near.z + 62]} width={0.9} color={palette.yellow} />
        ))}
      </group>
      <HoldSign at={[EXIT_X + 16, near.z + 62]} text={name} />
      <HoldSign at={[LINEUP_X - 16, near.z + 62]} text={name} />
      <group position={[-74, -0.19, -34]}>
        <ControlTower />
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Aircraft                                                            */
/* ------------------------------------------------------------------ */

/** Pose of every aircraft, recomputed once per frame and shared by all slots. */
const fleet = { poses: [] as AircraftPose[], at: -1 }
function poseFor(stand: number) {
  const w = wallClock()
  if (fleet.at !== w) {
    fleet.poses = aircraftAt(w)
    fleet.at = w
  }
  return fleet.poses.find((p) => p.stand === stand)
}

// A small, fixed material palette for the simulated carriers.
const liveries: Record<string, string> = { W5: '#13735c', EP: '#236e9e', IR: '#274c80', HH: '#a4324d', Y9: '#c84334', IV: '#176a81', QB: '#942944' }
const liveryFor = (code: string) => liveries[code] ?? palette.blue

function AircraftSlot({ stand }: { stand: number }) {
  const root = useRef<THREE.Group>(null)
  const service = useRef<THREE.Group>(null)
  const push = useRef<THREE.Group>(null)
  const [engines, setEngines] = useState(false)
  const [tail, setTail] = useState('MHD')
  const shadow = useRef<THREE.Group>(null)
  const shadowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#1c2333', transparent: true, opacity: 0.2, depthWrite: false }), [])
  const selected = useHall((s) => s.selected?.kind === 'aircraft' && s.selected.id === stand)
  const hovered = useHall((s) => s.hovered?.kind === 'aircraft' && s.hovered.id === stand)
  const select = useHall((s) => s.select)
  const hover = useHall((s) => s.hover)
  const [label, setLabel] = useState('')

  useFrame(() => {
    const p = poseFor(stand)
    const g = root.current
    if (!g) return
    g.visible = !!p
    if (shadow.current) shadow.current.visible = false
    if (!p) {
      if (selected) select(null)
      if (hovered) hover(null)
      return
    }
    g.position.set(p.x, -0.18 + p.y, p.z)
    g.rotation.order = 'YXZ'
    g.rotation.y = p.yaw
    g.rotation.x = -p.pitch
    // Beyond the sun's shadow map, a soft ground shadow shows how high the aircraft is.
    if (shadow.current && (p.z < -96 || p.x > 114 || p.x < -54)) {
      shadow.current.visible = true
      shadow.current.position.set(p.x, -0.17, p.z)
      shadow.current.rotation.y = p.yaw
      shadowMat.opacity = 0.22 / (1 + p.y / 40)
    }
    const code = p.flight.code.split(' ')[0]
    if (code !== tail) setTail(code)
    if (service.current) service.current.visible = p.servicing
    if (push.current) push.current.visible = p.pushTug
    if (p.engines !== engines) setEngines(p.engines)
    const l = `${p.flight.code} · ${p.phase}`
    if (l !== label && (selected || hovered)) setLabel(l)
  })

  return (
    <>
    <group ref={shadow} visible={false}>
      <mesh geometry={flatGeo} material={shadowMat} scale={[4.2, 1, AIRCRAFT_LENGTH]} />
      <mesh geometry={flatGeo} material={shadowMat} scale={[35.8, 1, 5]} position={[0, 0, -1]} />
    </group>
    <group
      ref={root}
      visible={false}
      onClick={(e) => {
        e.stopPropagation()
        if (root.current?.visible) select({ kind: 'aircraft', id: stand })
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        if (!root.current?.visible) return
        hover({ kind: 'aircraft', id: stand })
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        hover(null)
        document.body.style.cursor = ''
      }}
    >
      <Aircraft livery={liveryFor(tail)} beacon={engines} tail={tail} registration={`EP-MH${'ABC'[stand]}`} />
      {/* baggage train beside the forward hold, aircraft right side */}
      <group ref={service} visible={false}>
        <group position={[-5.2, 0, 6]} rotation={[0, Math.PI, 0]}>
          <BaggageTug state="towing" />
        </group>
        <group position={[-5.2, 0, 9.4]} rotation={[0, Math.PI, 0]}>
          <BaggageCart state="loaded" />
        </group>
        <group position={[-5.2, 0, 12.8]} rotation={[0, Math.PI, 0]}>
          <BaggageCart state="half" />
        </group>
      </group>
      <group ref={push} visible={false} position={[0, 0, AIRCRAFT_LENGTH / 2 + 2.2]} rotation={[0, -Math.PI / 2, 0]}>
        <BaggageTug state="towing" />
      </group>
      {(selected || hovered) && label && (
        <Html position={[0, 14, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div className={`chip ${selected ? 'chip--solid' : ''}`}>
            <span className="chip__code">{label.split(' · ')[0]}</span>
            <span className={selected ? 'chip__state' : 'chip__name'}>{label.split(' · ')[1]}</span>
          </div>
        </Html>
      )}
    </group>
    </>
  )
}

function Bridges() {
  return (
    <>
      {STAND_X.map((_, k) => (
        <JetBridge key={k} from={bridgeRoot(k)} to={doorPoint(k)} extend={() => poseFor(k)?.bridge ?? 0} />
      ))}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Selection helpers                                                   */
/* ------------------------------------------------------------------ */

const nodes = new Map<string, THREE.Object3D>()

function useSelectable(kind: 'counter' | 'lane' | 'gate' | 'carousel', id: string | number) {
  const selected = useHall((s) => s.selected?.kind === kind && s.selected.id === id)
  const hovered = useHall((s) => s.hovered?.kind === kind && s.hovered.id === id)
  const select = useHall((s) => s.select)
  const hover = useHall((s) => s.hover)
  const ref = useRef<THREE.Group>(null)
  useEffect(() => {
    if (ref.current) nodes.set(`${kind}:${id}`, ref.current)
    return () => void nodes.delete(`${kind}:${id}`)
  }, [kind, id])
  const handlers = {
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation()
      select({ kind, id } as never)
    },
    onPointerOver: (e: { stopPropagation: () => void }) => {
      e.stopPropagation()
      hover({ kind, id } as never)
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: () => {
      hover(null)
      document.body.style.cursor = ''
    },
  }
  return { ref, selected, hovered, handlers }
}

function Chip({ y, code, text, solid }: { y: number; code: string; text: string; solid: boolean }) {
  return (
    <Html position={[0, y, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
      <div className={`chip ${solid ? 'chip--solid' : ''}`}>
        <span className="chip__code">{code}</span>
        <span className={solid ? 'chip__state' : 'chip__name'}>{text}</span>
      </div>
    </Html>
  )
}

/* ------------------------------------------------------------------ */
/* Check-in counters                                                   */
/* ------------------------------------------------------------------ */

export function counterState(c: Counter): 'open' | 'busy' | 'closed' {
  if (!c.open && c.pax === null) return 'closed'
  return c.phase === 'service' ? 'busy' : 'open'
}

export const counterLabel = (c: Counter) =>
  c.closing ? 'Closing' : !c.open && c.pax === null ? 'Closed' : c.phase === 'service' ? 'Serving' : c.phase === 'walkup' ? 'Calling' : 'Open'

function CounterView({ index }: { index: number }) {
  useHall((s) => s.version)
  const sim = useHall((s) => s.sim)
  const c = sim.counters[index]
  const { ref, selected, hovered, handlers } = useSelectable('counter', c.spot.id)
  return (
    <group ref={ref} position={[c.spot.at[0], 0, c.spot.at[1]]} {...handlers}>
      {c.spot.kind === 'bagdrop' ? <BagDrop state={counterState(c)} number={c.spot.number} /> : <CheckInCounter state={counterState(c)} number={c.spot.number} />}
      {(selected || hovered) && <Brackets w={2.8} d={2.0} color={selected ? palette.blue : '#a9bcf6'} />}
      {(selected || hovered) && <Chip y={2.95} code={`${c.spot.kind === 'bagdrop' ? 'BD' : 'CK'}-${c.spot.number}`} text={counterLabel(c)} solid={selected} />}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Security lanes                                                      */
/* ------------------------------------------------------------------ */

export function laneLabel(l: Lane, sim: { pax: Map<number, Pax> }) {
  if (!l.open) return 'Closed'
  if (l.closing) return 'Closing'
  const blocked =
    (l.arch !== null && sim.pax.get(l.arch)?.phase === 'atArch') || (l.divest !== null && sim.pax.get(l.divest)?.phase === 'blockedDivest')
  if (blocked) return 'Blocked'
  if (l.divest !== null || l.arch !== null || l.hold !== null || l.reclaim.some((r) => r !== null)) return 'Screening'
  return 'Open'
}

function LaneSign({ n, smart = false }: { n: number; smart?: boolean }) {
  return (
    <group>
      <Rod radius={0.035} length={2.2} position={[0, 1.1, 0]} color={palette.steel} />
      <Block size={[0.7, 0.42, 0.08]} position={[0, 2.25, 0]} color={smart ? palette.ok : palette.blue} />
      <Print
        width={0.64}
        height={0.36}
        position={[0, 2.25, 0.045]}
        draw={(ctx, w, h) => {
          ctx.fillStyle = smart ? palette.ok : palette.blue
          ctx.fillRect(0, 0, w, h)
          ctx.fillStyle = '#fff'
          ctx.font = `700 ${h * 0.62}px Inter, sans-serif`
          ctx.textBaseline = 'middle'
          ctx.fillText(String(n), w * 0.08, h * 0.54)
          ctx.font = `600 ${h * 0.22}px Inter, sans-serif`
          ctx.fillText(smart ? 'SMART' : 'LANE', w * 0.44, h * 0.5)
        }}
      />
    </group>
  )
}

function LaneView({ index }: { index: number }) {
  useHall((s) => s.version)
  const sim = useHall((s) => s.sim)
  const l = sim.lanes[index]
  const sp = l.spot
  const { ref, selected, hovered, handlers } = useSelectable('lane', sp.id)
  const [alarm, setAlarm] = useState(false)
  useFrame(() => {
    const on = useHall.getState().sim.t < l.flashUntil
    if (on !== alarm) setAlarm(on)
  })
  const label = laneLabel(l, sim)
  return (
    <group ref={ref} {...handlers}>
      <group position={[sp.at[0], 0, sp.at[1]]} rotation={[0, Math.PI, 0]}>
        <XRayScanner state={!l.open ? 'idle' : label === 'Blocked' ? 'fault' : 'running'} trays={false} />
      </group>
      <group position={[-27.75, 0, sp.at[1]]}>
        <ReclaimTable />
      </group>
      {sp.smart && (
        <group position={[-25.6, 0, sp.at[1] - 0.86]}>
          <TrayReturn />
        </group>
      )}
      <group position={[sp.arch[0], 0, sp.arch[1]]} rotation={[0, Math.PI / 2, 0]}>
        <WalkthroughArch state={!l.open && l.arch === null ? 'off' : alarm ? 'alarm' : 'clear'} />
      </group>
      <group position={[sp.hold[0], 0, sp.hold[1]]} rotation={[0, Math.PI, 0]}>
        <SearchStation active={l.hold !== null} />
      </group>
      <group position={[-22.4, 0, sp.at[1] - 0.8]}>
        <LaneSign n={sp.number} smart={sp.smart} />
      </group>
      <group position={[sp.at[0] - 1.4, 0, sp.at[1] + 1.2]}>
        {(selected || hovered) && <Brackets w={7.6} d={3.6} color={selected ? palette.blue : '#a9bcf6'} />}
        {(selected || hovered) && <Chip y={2.9} code={`Lane ${sp.number}`} text={label} solid={selected} />}
      </group>
    </group>
  )
}

/** Counters and lanes come from the running design, so switching designs rebuilds them. */
function Processors() {
  const sim = useHall((st) => st.sim)
  return (
    <>
      {sim.counters.map((c, i) => (
        <CounterView key={`${sim.runId}:${c.spot.id}`} index={i} />
      ))}
      {sim.lanes.map((l, i) => (
        <LaneView key={`${sim.runId}:${l.spot.id}`} index={i} />
      ))}
    </>
  )
}

function TrayView({ id }: { id: number }) {
  const ref = useRef<THREE.Group>(null)
  const sim = useHall((s) => s.sim)
  const tray = sim.trays.get(id)
  useFrame(() => {
    const t = sim.trays.get(id)
    if (!t || !ref.current) return
    const sp = sim.lanes[t.lane].spot
    ref.current.position.set(sp.beltFrom - t.s, 0.69, sp.at[1])
  })
  if (!tray) return null
  return (
    <group ref={ref}>
      <Tray color={tray.color} />
    </group>
  )
}

function Trays() {
  useHall((s) => s.version)
  const sim = useHall((s) => s.sim)
  return (
    <>
      {[...sim.trays.keys()].map((id) => (
        <TrayView key={`${sim.runId}:${id}`} id={id} />
      ))}
    </>
  )
}

function OfficerView({ o }: { o: Officer }) {
  const ref = useRef<THREE.Group>(null)
  const motion = useMemo<Motion>(() => ({ stride: 0, amount: 0 }), [])
  const last = useRef<[number, number] | null>(null)
  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    const [lx, lz] = last.current ?? [o.x, o.z]
    const dist = Math.hypot(o.x - lx, o.z - lz)
    last.current = [o.x, o.z]
    g.position.set(o.x, 0, o.z)
    let dy = o.yaw - g.rotation.y
    dy = Math.atan2(Math.sin(dy), Math.cos(dy))
    g.rotation.y += dy * Math.min(1, dt * 10)
    motion.stride += dist * 5.2
    motion.amount += ((dist > 0.0005 ? 1 : 0) - motion.amount) * Math.min(1, dt * 8)
  })
  return (
    <group ref={ref} position={[o.x, 0, o.z]}>
      <Person look={{ role: 'officer', skin: palette.skin[o.id % 4] }} motion={motion} phase={o.id} />
    </group>
  )
}

function Officers() {
  useHall((s) => s.version)
  const sim = useHall((s) => s.sim)
  return (
    <>
      {sim.officers.map((o) => (
        <OfficerView key={`${sim.runId}:${o.id}`} o={o} />
      ))}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Passengers                                                          */
/* ------------------------------------------------------------------ */

export const phaseLabel: Record<Pax['phase'], string> = {
  toTerminal: 'Walking in from the curb',
  queue: 'Queuing for check-in',
  toCounter: 'Walking to counter',
  service: 'Checking in',
  toSecurity: 'Walking to security',
  secQueue: 'Queuing for security',
  toLane: 'Walking to lane',
  divest: 'Loading trays',
  blockedDivest: 'Waiting for the arch',
  toArch: 'Walking to arch',
  atArch: 'Held at arch',
  toHold: 'Alarm — to search',
  hold: 'Waiting for officer',
  search: 'Being searched',
  searched: 'Waiting for reclaim',
  toReclaim: 'Walking to reclaim',
  reclaimWait: 'Waiting for bags',
  reclaim: 'Repacking',
  toShop: 'Going shopping',
  shopping: 'Shopping',
  toGateArea: 'Walking to gate',
  seated: 'Seated at gate',
  waiting: 'Waiting at gate',
  toBoardQueue: 'Lining up to board',
  boardQueue: 'In boarding queue',
  scan: 'Boarding pass scan',
  boarding: 'Boarding',
  toRebook: 'Missed — to rebooking',
  rebook: 'Rebooking',
  toLandside: 'Turned away — check-in closed',
  toCafe: 'Going for coffee',
  cafeQueue: 'Café queue',
  toCafeCounter: 'Walking to the counter',
  cafeService: 'Ordering coffee',
  toCafeSeat: 'Finding a table',
  cafeSeated: 'Having coffee',
  deplaning: 'Leaving the aircraft',
  toClaim: 'Walking to baggage claim',
  claimWait: 'Waiting for their bag',
  claimPick: 'Lifting the bag off',
  toExit: 'Walking out through customs',
  waitGreeter: 'Looking for their greeter',
  toMeet: 'Spotted their greeter',
  meeting: 'Greeting',
  toCarPark: 'Walking to the car park',
  toTaxiQueue: 'Heading for the taxi rank',
  taxiQueue: 'Queuing for a taxi',
  toTaxi: 'Walking to the taxi',
  taxiBoard: 'Loading the taxi',
  toPickup: 'Walking to the pick-up bay',
  curbWait: 'Waiting for their ride',
  toRail: 'Walking to the arrivals rail',
  greeting: 'Waiting at the rail',
  inCar: 'Looking for a parking bay',
  toCar: 'Walking back to the car',
  toFarewell: 'Walking them to the doors',
  farewell: 'Saying goodbye',
}

const ringGeo = new THREE.RingGeometry(0.34, 0.42, 40)

// `phase` is passed so the memo re-renders the label when the phase changes.
/** Below this camera zoom, people render as low-detail stand-ins. */
const LOD_ZOOM = 32

/* Personal space. Routes are shared polylines, so without it people walk
 * through each other. Everyone on foot is hashed into 1 m cells once per
 * frame; a walker is then pushed sideways out of anyone closer than NEAR.
 * This only moves the drawn figure: the simulation, and so every statistic,
 * is untouched. */
const NEAR = 0.66
const space = { cells: new Map<number, Pax[]>() }
const cellOf = (x: number, z: number) => (Math.floor(x) + 4096) * 8192 + Math.floor(z) + 4096

function CrowdSpace() {
  useFrame(() => {
    space.cells.clear()
    for (const p of useHall.getState().sim.pax.values()) {
      if (p.phase === 'shopping' || p.phase === 'inCar' || p.y > 0.3) continue
      const k = cellOf(p.x, p.z)
      const cell = space.cells.get(k)
      if (cell) cell.push(p)
      else space.cells.set(k, [p])
    }
  }, -1)
  return null
}

/** Sideways push that keeps `p` out of its neighbours' space, at most 0.35 m. */
function personalSpace(p: Pax, out: { x: number; z: number }) {
  let px = 0
  let pz = 0
  const cx = Math.floor(p.x)
  const cz = Math.floor(p.z)
  for (let ix = cx - 1; ix <= cx + 1; ix++) {
    for (let iz = cz - 1; iz <= cz + 1; iz++) {
      const cell = space.cells.get((ix + 4096) * 8192 + iz + 4096)
      if (!cell) continue
      for (const q of cell) {
        if (q === p) continue
        let dx = p.x - q.x
        let dz = p.z - q.z
        let d = Math.hypot(dx, dz)
        if (d >= NEAR) continue
        if (d < 0.02) {
          // Exactly on top of each other: part along a direction fixed by their ids.
          const a = (p.id * 2.399 + (p.id > q.id ? 0 : Math.PI)) % (Math.PI * 2)
          dx = Math.cos(a)
          dz = Math.sin(a)
          d = 1
        }
        const push = ((NEAR - d) / NEAR) * 0.5
        px += (dx / d) * push
        pz += (dz / d) * push
      }
    }
  }
  const m = Math.hypot(px, pz)
  const k = m > 0.35 ? 0.35 / m : 1
  out.x = px * k
  out.z = pz * k
}

/** Mood marker: a small gem above the head, coloured by mood band. */
// Sits just above the hair: higher markers drift away from their owners in the isometric view.
const moodGeo = new THREE.OctahedronGeometry(0.1, 0)
const moodMats = {
  good: new THREE.MeshStandardMaterial({ color: palette.ok, emissive: palette.ok, emissiveIntensity: 0.6, roughness: 0.3 }),
  meh: new THREE.MeshStandardMaterial({ color: palette.warn, emissive: palette.warn, emissiveIntensity: 0.6, roughness: 0.3 }),
  bad: new THREE.MeshStandardMaterial({ color: palette.fault, emissive: palette.fault, emissiveIntensity: 0.7, roughness: 0.3 }),
}
export const moodBand = (m: number) => (m >= 0.66 ? 'good' : m >= 0.33 ? 'meh' : 'bad')

const Agent = memo(function Agent({ p, hasBag, phase }: { p: Pax; hasBag: boolean; phase: Pax['phase'] }) {
  const ref = useRef<THREE.Group>(null)
  const marker = useRef<THREE.Mesh>(null)
  const full = useRef<THREE.Group>(null)
  const [detail, setDetail] = useState(false)
  const projected = useMemo(() => new THREE.Vector3(), [])
  const motion = useMemo<Motion>(() => ({ stride: Math.random() * 6, amount: 0 }), [])
  const selected = useHall((s) => s.selected?.kind === 'pax' && s.selected.id === p.id)
  const hovered = useHall((s) => s.hovered?.kind === 'pax' && s.hovered.id === p.id)
  const select = useHall((s) => s.select)
  const hover = useHall((s) => s.hover)
  const last = useRef<[number, number] | null>(null)
  const camera = useThree((st) => st.camera)
  const aside = useMemo(() => ({ x: 0, z: 0 }), [])
  const want = useMemo(() => ({ x: 0, z: 0 }), [])

  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    const [lx, lz] = last.current ?? [p.x, p.z]
    const dist = Math.hypot(p.x - lx, p.z - lz)
    last.current = [p.x, p.z]
    // People who are moving step around others; people standing in a spot keep it.
    want.x = want.z = 0
    if (motion.amount > 0.05 && p.y < 0.3) personalSpace(p, want)
    const ease = Math.min(1, dt * 5)
    aside.x += (want.x - aside.x) * ease
    aside.z += (want.z - aside.z) * ease
    g.position.set(p.x + aside.x, p.y + (p.z > CURB_Z + 0.1 && p.z < PARK.minZ ? -0.2 : 0), p.z + aside.z)
    // Mount articulated people only near the viewport. A small margin avoids
    // swapping models at the screen edge while the user is panning.
    let detailed = selected || hovered
    if (!detailed && camera.zoom >= LOD_ZOOM - (detail ? 3 : 0)) {
      projected.copy(g.position)
      projected.y += 0.9
      projected.project(camera)
      const margin = detail ? 1.6 : 1.25
      detailed = Math.abs(projected.x) < margin && Math.abs(projected.y) < margin
    }
    if (detail !== detailed) setDetail(detailed)
    // Shortest-arc yaw smoothing so turns read as turns, not snaps.
    let dy = p.yaw - g.rotation.y
    dy = Math.atan2(Math.sin(dy), Math.cos(dy))
    g.rotation.y += dy * Math.min(1, dt * 10)
    motion.stride += dist * 5.2
    const walking = dist > 0.0005 ? 1 : 0
    motion.amount += (walking - motion.amount) * Math.min(1, dt * 8)
    // A slight lean into the stride.
    if (full.current) full.current.rotation.x = motion.amount * 0.05
    const m = marker.current
    if (m) {
      m.visible = useHall.getState().overlays.moods
      if (m.visible) {
        m.material = moodMats[moodBand(p.mood)]
        m.rotation.y += dt * 2
        m.position.y = 1.97 + Math.sin(performance.now() / 400 + p.id) * 0.025
      }
    }
  })

  return (
    <group
      ref={ref}
      position={[p.x, 0, p.z]}
      rotation={[0, p.yaw, 0]}
      onClick={(e) => {
        e.stopPropagation()
        select({ kind: 'pax', id: p.id })
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        hover({ kind: 'pax', id: p.id })
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        hover(null)
        document.body.style.cursor = ''
      }}
    >
      {detail ? (
        <group ref={full}>
          <Person look={p.look} motion={motion} showBag={hasBag} phase={p.id * 0.7} pose={phase === 'seated' || phase === 'cafeSeated' ? 'sit' : 'stand'} />
        </group>
      ) : (
        <PersonLite look={p.look} pose={phase === 'seated' || phase === 'cafeSeated' ? 'sit' : 'stand'} />
      )}
      <mesh ref={marker} geometry={moodGeo} material={moodMats.good} position={[0, 1.97, 0]} visible={false} />
      {(selected || hovered) && (
        <mesh geometry={ringGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} material={surface(selected ? palette.blue : '#a9bcf6', 'satin')} />
      )}
      {(selected || hovered) && <Chip y={2.15} code={p.code} text={phaseLabel[p.phase]} solid={selected} />}
    </group>
  )
})

function Crowd() {
  useHall((s) => s.version)
  const sim = useHall((s) => s.sim)
  return (
    <>
      {[...sim.pax.values()]
        .filter((p) => p.phase !== 'shopping' && p.phase !== 'inCar')
        .map((p) => (
          <Agent key={`${sim.runId}:${p.id}`} p={p} hasBag={p.hasBag} phase={p.phase} />
        ))}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Crowding heatmap                                                    */
/* ------------------------------------------------------------------ */

/** Floor area covered by the heatmap (terminal, concourse and forecourt). */
const HEAT = { minX: -40, maxX: 94, minZ: -18, maxZ: 66, res: 2 }
const HEAT_W = (HEAT.maxX - HEAT.minX) * HEAT.res
const HEAT_H = (HEAT.maxZ - HEAT.minZ) * HEAT.res
/** People per m² shown at full colour. */
export const HEAT_PEAK = 1.5

/** Sequential blue ramp, light to dark, with alpha rising from zero. */
const RAMP = [
  [223, 232, 255],
  [79, 124, 255],
  [29, 63, 179],
  [20, 26, 107],
]
function rampAt(u: number) {
  const k = Math.min(RAMP.length - 1.001, u * (RAMP.length - 1))
  const i = Math.floor(k)
  const f = k - i
  return RAMP[i].map((c, j) => c + (RAMP[i + 1][j] - c) * f)
}

function CrowdHeat() {
  const on = useHall((st) => st.overlays.crowding)
  const { canvas, texture, grid, kernel, R } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = HEAT_W
    c.height = HEAT_H
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.magFilter = THREE.LinearFilter
    // Gaussian splat ~1.2 m radius, normalised so each person adds 1 person in total.
    const rad = 3
    const k: number[] = []
    let sum = 0
    for (let dz = -rad; dz <= rad; dz++)
      for (let dx = -rad; dx <= rad; dx++) {
        const w = Math.exp(-(dx * dx + dz * dz) / (2 * 1.4 * 1.4))
        k.push(w)
        sum += w
      }
    const cellArea = 1 / (HEAT.res * HEAT.res)
    return { canvas: c, texture: t, grid: new Float32Array(HEAT_W * HEAT_H), kernel: k.map((w) => w / sum / cellArea), R: rad }
  }, [])
  const since = useRef(1)

  useFrame((_, dt) => {
    if (!on) return
    since.current += dt
    if (since.current < 0.4) return
    since.current = 0
    grid.fill(0)
    const sim = useHall.getState().sim
    for (const p of sim.pax.values()) {
      if (p.phase === 'shopping' || p.phase === 'inCar' || p.y > 0.5) continue
      const cx = Math.round((p.x - HEAT.minX) * HEAT.res)
      const cz = Math.round((p.z - HEAT.minZ) * HEAT.res)
      let ki = 0
      for (let dz = -R; dz <= R; dz++)
        for (let dx = -R; dx <= R; dx++, ki++) {
          const x = cx + dx
          const z = cz + dz
          if (x >= 0 && z >= 0 && x < HEAT_W && z < HEAT_H) grid[z * HEAT_W + x] += kernel[ki]
        }
    }
    const ctx = canvas.getContext('2d')!
    const img = ctx.createImageData(HEAT_W, HEAT_H)
    for (let i = 0; i < grid.length; i++) {
      const u = Math.min(1, grid[i] / HEAT_PEAK)
      if (u < 0.03) continue
      const [r, g, b] = rampAt(u)
      img.data[i * 4] = r
      img.data[i * 4 + 1] = g
      img.data[i * 4 + 2] = b
      img.data[i * 4 + 3] = Math.round(Math.min(1, 0.25 + u) * 200)
    }
    ctx.putImageData(img, 0, 0)
    texture.needsUpdate = true
  })

  if (!on) return null
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(HEAT.minX + HEAT.maxX) / 2, 0.06, (HEAT.minZ + HEAT.maxZ) / 2]} renderOrder={3}>
      <planeGeometry args={[HEAT.maxX - HEAT.minX, HEAT.maxZ - HEAT.minZ]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

/* ------------------------------------------------------------------ */
/* Simulation clock                                                    */
/* ------------------------------------------------------------------ */

/** Dev-only: expose the three.js scene for console inspection. */
function DevExpose() {
  const scene = useThree((st) => st.scene)
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __scene: THREE.Scene }).__scene = scene
  }, [scene])
  return null
}

function SimDriver() {
  const sinceSync = useRef(0)
  useFrame((_, dt) => {
    const s = useHall.getState()
    // Cap long frames (tab switches) so the sim doesn't lurch forward.
    if (s.running && !s.jump) s.sim.advance(Math.min(dt, 0.25) * s.speed)
    sinceSync.current += dt
    // Structural changes re-render immediately; numbers refresh at 5 Hz.
    if (s.sim.version !== s.version || sinceSync.current > 0.2) {
      sinceSync.current = 0
      s.sync()
    }
  })
  return null
}

/* ------------------------------------------------------------------ */
/* Camera                                                              */
/* ------------------------------------------------------------------ */

const box = (x0: number, z0: number, x1: number, z1: number, h = 2.4) => new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, h, z1))
const entranceBox = box(DOOR[0] - 8, HALL.maxZ, DOOR[0] + 8, CANOPY.z1, CANOPY_Y + 0.6)

export const zoneBoxes: Record<Zone, THREE.Box3> = {
  terminal: box(SEC.minX, CONC.minZ - 6, CONC.maxX, ROAD.minZ + 4),
  landside: box(PLAZA.minX - 18, HALL.maxZ - 4, PLAZA.maxX + 6, ROAD.maxZ + 1, 7),
  checkin: box(HALL.minX, HALL.minZ, HALL.maxX, HALL.maxZ),
  security: box(SEC.minX, SEC.minZ, SEC.maxX, SEC.maxZ),
  gates: box(CONC.minX, CONC.minZ, CONC.maxX, CONC.maxZ),
  arrivals: box(ARR.minX - 1, ARR.minZ, PLAZA.maxX - 1, CURB_Z + 2.6, 3),
  parking: box(PARK.minX - 1, CURB_Z - 1, PARK.maxX + 2, PARK.maxZ, 3),
  airside: box(-40, TAXIWAY_Z - 4, 110, CONC.minZ, 12),
}

function Director() {
  const ref = useRef<CameraControls>(null)
  const camera = useThree((s) => s.camera as THREE.OrthographicCamera)
  const size = useThree((s) => s.size)
  const selected = useHall((s) => s.selected)
  const command = useHall((s) => s.command)

  const frameZone = (animate = true) => ref.current && frameBox(ref.current, camera, size, zoneBoxes[useHall.getState().zone], { animate, maxZoom: 60 })
  const setOverviewAngle = (c: CameraControls) => {
    const zone = useHall.getState().zone
    if (size.width < size.height * 0.8 && (zone === 'terminal' || zone === 'gates' || zone === 'airside')) {
      // Fit the long axis of the concourse along the taller phone viewport.
      void c.setLookAt(27, 31, 6, 0, 0, 0, false)
    } else resetAngle(c)
  }
  const setEntranceAngle = (c: CameraControls) => {
    c.maxPolarAngle = 1.8
    camera.near = 0.1
    camera.updateProjectionMatrix()
    const target = entranceBox.getCenter(new THREE.Vector3())
    const eye = target.clone().addScaledVector(new THREE.Vector3(0.26, 0.075, 1).normalize(), 15)
    void c.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, false)
  }
  const frameEntrance = (c: CameraControls, animate = true) => frameBox(c, camera, size, entranceBox, { maxZoom: 58, eyeDistance: 15, animate })

  useEffect(() => {
    if (!ref.current) return
    if (useHall.getState().entrance) {
      setEntranceAngle(ref.current)
      frameEntrance(ref.current, false)
    } else {
      setOverviewAngle(ref.current)
      frameZone(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const selKey = selected ? `${selected.kind}:${selected.id}` : ''
  const frameSelection = (c: CameraControls, selection: NonNullable<typeof selected>) => {
    const node = nodes.get(`${selection.kind}:${selection.id}`)
    if (selection.kind === 'aircraft') {
      const ins = overlayInsets(size.width, size.height)
      void c.zoomTo(Math.max(3, Math.min(20, (size.width - ins.l - ins.r) / 46, (size.height - ins.t - ins.b) / 38)), true)
    } else if (node) frameBox(c, camera, size, new THREE.Box3().setFromObject(node).expandByScalar(0.6), { tight: true, maxZoom: 90, eyeDistance: useHall.getState().entrance ? 16 : 60 })
  }
  useEffect(() => {
    const c = ref.current
    if (!c || !selected) return
    if (selected.kind === 'pax') {
      if (camera.zoom < 70) void c.zoomTo(70, true)
    } else frameSelection(c, selected)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selKey])

  useEffect(() => {
    const c = ref.current
    if (!c || !command) return
    if (command.kind === 'reframe') {
      const { selected: selection, entrance } = useHall.getState()
      if (selection) frameSelection(c, selection)
      else if (entrance) frameEntrance(c)
      else frameZone()
      return
    }
    if (command.kind === 'street') {
      setEntranceAngle(c)
      frameEntrance(c, false)
      return
    }
    if (command.kind === 'home') {
      c.maxPolarAngle = 1.2
      camera.near = -400
      camera.updateProjectionMatrix()
      useHall.getState().select(null)
      setOverviewAngle(c)
      frameZone()
    } else void c.zoomTo(camera.zoom * (command.kind === 'zoom-in' ? 1.35 : 1 / 1.35), true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command])

  // Follow a selected passenger or aircraft, keeping them clear of the inspector card.
  const right = useMemo(() => new THREE.Vector3(), [])
  const up = useMemo(() => new THREE.Vector3(), [])
  const follow = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    const c = ref.current
    const sel = useHall.getState().selected
    if (!c || (sel?.kind !== 'pax' && sel?.kind !== 'aircraft')) return
    let x: number
    let z: number
    let y = 0.9
    if (sel.kind === 'pax') {
      const p = useHall.getState().sim.pax.get(sel.id)
      if (!p) return
      ;[x, z] = [p.x, p.z]
    } else {
      const a = poseFor(sel.id)
      if (!a) return
      ;[x, z, y] = [a.x, a.z, a.y + 4]
    }
    const ins = overlayInsets(size.width, size.height)
    right.setFromMatrixColumn(camera.matrixWorld, 0)
    up.setFromMatrixColumn(camera.matrixWorld, 1)
    const zoom = camera.zoom
    const t = follow.set(x, y, z)
      .addScaledVector(right, -(ins.l - ins.r) / 2 / zoom)
      .addScaledVector(up, (ins.t - ins.b) / 2 / zoom)
    void c.moveTo(t.x, t.y, t.z, true)
  })

  return <CameraControls ref={ref} makeDefault minPolarAngle={0.45} maxPolarAngle={1.2} minZoom={1.5} maxZoom={260} smoothTime={0.3} dollyToCursor />
}

/** Keeps the night factor flowing to CSS so the UI can adapt its chrome. */
function NightToCss() {
  const last = useRef(-1)
  useFrame(() => {
    const v = Math.round(sky.night * 20) / 20
    if (v !== last.current) {
      last.current = v
      document.documentElement.style.setProperty('--night', String(v))
    }
  })
  return null
}

/* ------------------------------------------------------------------ */

function EntranceHaze() {
  const entrance = useHall(s => s.entrance)
  const fog = useRef<THREE.Fog>(null)
  useFrame(({ scene }) => {
    if (fog.current && scene.background instanceof THREE.Color) fog.current.color.copy(scene.background)
  })
  return entrance ? <fog ref={fog} attach="fog" args={['#dde4f5', 21, 54]} /> : null
}

function HallLighting() {
  const compact = useThree((s) => s.size.width <= 1024)
  return <DayLight key={String(compact)} hour={simHour} centre={[22, 0, -12]} extent={86} mapSize={compact ? 2048 : 4096} />
}

export function Hall() {
  const select = useHall((s) => s.select)
  return (
    <Canvas {...canvasProps} dpr={[1, 1.5]} camera={{ position: HOME_DIR.clone().multiplyScalar(80).toArray(), zoom: 20, near: -400, far: 800 }} onPointerMissed={() => select(null)}>
      <EntranceHaze />
      <HallLighting />
      <NightToCss />
      <Apron />
      <Grounds />
      <Forecourt />
      <Traffic />
      <Building />
      <ArrivalsHall />
      <Carousels />
      <Taxis />
      <CarPark />
      <ParkCars />
      <LiveBoard />
      <group position={[queueOrigin[0], 0, queueOrigin[1]]} rotation={[0, queueYaw, 0]}>
        <QueueLane {...queueSpec} />
      </group>
      <group position={[secQueueOrigin[0], 0, secQueueOrigin[1]]} rotation={[0, secQueueYaw, 0]}>
        <QueueLane {...secQueueSpec} />
      </group>
      <Processors />
      <CrowdHeat />
      <CrowdSpace />
      <Trays />
      <Officers />
      <Crowd />
      {STAND_X.map((_, k) => (
        <AircraftSlot key={k} stand={k} />
      ))}
      <Bridges />
      <SimDriver />
      <DevExpose />
      <Director />
    </Canvas>
  )
}
