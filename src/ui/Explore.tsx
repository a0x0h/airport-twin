import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, Building2, BusFront, CarFront, ChevronDown, CircleHelp, DoorOpen, Luggage, MapPin, MousePointer2, PlaneLanding, PlaneTakeoff, ScanLine, SlidersHorizontal, TicketCheck, X } from 'lucide-react'
import { isPhone, useHall, type Zone } from '../hallStore'

export type Area = Zone | 'entrance'

const areas = [
  { id: 'terminal', label: 'Overview', icon: Building2 },
  { id: 'entrance', label: 'Entrance', icon: DoorOpen },
  { id: 'landside', label: 'Curb', icon: BusFront },
  { id: 'checkin', label: 'Check-in', icon: Luggage },
  { id: 'security', label: 'Security', icon: ScanLine },
  { id: 'gates', label: 'Gates', icon: TicketCheck },
  { id: 'airside', label: 'Airside', icon: PlaneTakeoff },
  { id: 'arrivals', label: 'Arrivals', icon: PlaneLanding },
  { id: 'parking', label: 'Parking', icon: CarFront },
] as const

export function visit(area: Area) {
  const s = useHall.getState()
  if (area === 'entrance') s.view('street')
  else s.setZone(area)
  if (isPhone()) s.setUi({ sheet: 'peek' })
}

export function AreaNavigation() {
  const current = useHall(s => s.entrance ? 'entrance' : s.zone)
  const active = areas.find(a => a.id === current)!
  return (
    <nav className="areas" aria-label="Airport areas">
      {areas.map(({ id, label, icon: Symbol }) => (
        <button key={id} onClick={() => visit(id)} aria-current={current === id ? 'location' : undefined}>
          <Symbol size={20} aria-hidden />{label}
        </button>
      ))}
      <label className="area-picker">
        <active.icon size={19} aria-hidden />
        <select aria-label="Airport area" value={current} onChange={e => visit(e.target.value as Area)}>
          {areas.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
        <ChevronDown size={16} aria-hidden />
      </label>
    </nav>
  )
}

const stops: { area: Area; title: string; tip: string }[] = [
  { area: 'entrance', title: 'Departures entrance', tip: 'Watch cars drop off passengers. Drag to orbit, then scroll or pinch to zoom in.' },
  { area: 'checkin', title: 'Check-in desks', tip: 'Select a desk to see how long passengers wait. You can open or close a counter from its details.' },
  { area: 'security', title: 'Security lanes', tip: 'Select a lane to check its workload. Open Layers and turn on the heatmap to spot crowded areas.' },
  { area: 'gates', title: 'Boarding gates', tip: 'Select a gate to see the next departure and how many passengers are waiting to board.' },
  { area: 'airside', title: 'On the apron', tip: 'Select a plane to follow it. If the stands are empty, use Timeline to move closer to a departure.' },
  { area: 'arrivals', title: 'Baggage claim', tip: 'Select a carousel to check bags and waiting passengers. Select a person to follow their route.' },
  { area: 'parking', title: 'P1 parking', tip: 'Open Details for the bay map and entry queue. Switch to Controls to change passenger demand.' },
]

export function Guide({ close, step, setStep }: { close: () => void; step: number; setStep: (step: number) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const current = useHall(s => s.entrance ? 'entrance' : s.zone)
  const setUi = useHall(s => s.setUi)
  const stop = stops[step]
  useEffect(() => {
    if (stop) next.current?.focus({ preventScroll: true })
    else {
      dialog.current?.showModal()
      dialog.current?.querySelector<HTMLButtonElement>('.start-tour')?.focus()
    }
  }, [stop])
  useEffect(() => {
    if (stop && current !== stop.area) close()
  }, [current, stop, close])
  const go = (index: number) => {
    if (index >= stops.length) {
      visit('terminal')
      close()
      return
    }
    setUi({ collapsed: false })
    visit(stops[index].area)
    setStep(index)
  }
  if (stop) {
    return (
      <section className="tour card" aria-label="Airport tour">
        <button className="exit-guide" onClick={close} aria-label="End tour"><X size={18} /></button>
        <div aria-live="polite">
          <small>Airport tour · {step + 1} of {stops.length}</small>
          <h2>{stop.title}</h2>
          <p>{stop.tip}</p>
        </div>
        <div className="tour-buttons">
          <button onClick={() => step === 0 ? setStep(-1) : go(step - 1)}><ArrowLeft size={16} /> Back</button>
          <button ref={next} onClick={() => go(step + 1)}>{step === stops.length - 1 ? 'Finish tour' : 'Next stop'} <ArrowRight size={16} /></button>
        </div>
      </section>
    )
  }
  return (
    <dialog ref={dialog} className="airport-guide" aria-labelledby="guide-title" onCancel={close}
      onClick={e => { if (e.target === e.currentTarget) close() }}>
      <div>
        <button className="exit-guide" onClick={close} aria-label="Close guide"><X size={20} /></button>
        <h2 id="guide-title"><CircleHelp size={22} /> Explore Mashhad Airport</h2>
        <button className="start-tour" onClick={() => go(0)}>
          <MapPin size={22} />
          <span><b>Take the airport tour</b><small>7 stops from the entrance to P1 parking</small></span>
          <ArrowRight size={20} />
        </button>
        <h3>Move around</h3>
        <p>Drag to orbit. Right-drag to pan. Scroll or pinch to zoom. Use the home button to reset the camera.</p>
        <h3>Inspect the simulation</h3>
        <p>Select a passenger or aircraft to follow it. Select a desk, lane, gate or carousel to inspect it. Use Details to return to the current area.</p>
        <div className="guide-actions">
          <button onClick={() => { visit('checkin'); close() }}><MousePointer2 size={16} /> Try check-in</button>
          <button onClick={() => {
            useHall.getState().select(null)
            setUi({ controls: true, collapsed: false, sheet: 'half' })
            close()
          }}><SlidersHorizontal size={16} /> Open controls</button>
        </div>
        <h3>Change time</h3>
        <p>Pause to inspect a moment. At 60×, one second advances a minute. Drag the timeline to rewind or jump ahead. Rewinding removes later changes.</p>
        <div className="shortcuts">
          {[['Space', 'Play or pause'], ['T', 'Timeline'], ['H', 'Hide or show panels'], ['?', 'Guide'], ['+ / −', 'Zoom'], ['Esc', 'Back or close']].map(([key, action]) =>
            <div key={key}><kbd>{key}</kbd>{action}</div>
          )}
        </div>
      </div>
    </dialog>
  )
}
