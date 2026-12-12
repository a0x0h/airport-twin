import type { ReactNode } from 'react'
import type { ViewCommand } from '../store'

/* Icons: 20px grid, 1.75 stroke, round caps. */
export const Icon = ({ d, size = 18 }: { d: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
)

export const icons = {
  aircraft: <path d="M9 3.2Q10 0 11 3.2L11.3 7l6.5 4v1.6l-6.5-2 .1 4.6 2 1.7v1.2L10 17l-3.4 1.1v-1.2l2-1.7.1-4.6-6.5 2V11l6.5-4Z" fill="currentColor" strokeWidth="0.8" />,
  plus: <path d="M10 4.5v11M4.5 10h11" />,
  minus: <path d="M4.5 10h11" />,
  more: <path d="M4.5 10h.01M10 10h.01M15.5 10h.01" strokeWidth={3} />,
  home: <path d="M3.5 9 10 3.5 16.5 9v7a.5.5 0 0 1-.5.5h-3.5v-4.5h-5v4.5H4a.5.5 0 0 1-.5-.5Z" />,
  back: <path d="M12 4.5 6.5 10l5.5 5.5" />,
  play: <path d="M6.5 4.5v11l9-5.5Z" fill="currentColor" />,
  pause: <path d="M7 4.5v11M13 4.5v11" strokeWidth={2.4} />,
  restart: <path d="M4 10a6 6 0 1 0 1.8-4.3M4 3.5V6h2.5" />,
  walls: (
    <>
      <path d="M3 16.5h14M4.5 16.5V8.5L10 4l5.5 4.5v8" />
      <path d="M8 16.5v-4h4v4" />
    </>
  ),
  wallsCut: (
    <>
      <path d="M3 16.5h14M4.5 16.5V11h11v5.5" />
      <path d="M4.5 8.5 10 4l5.5 4.5" strokeDasharray="1.5 2" />
    </>
  ),
  wallsDown: (
    <>
      <path d="M3 16.5h14" />
      <path d="M4.5 14h11" strokeDasharray="1.5 2" />
    </>
  ),
  mood: (
    <>
      <circle cx="10" cy="10" r="6.5" />
      <path d="M7.3 11.6c.7 1 1.6 1.5 2.7 1.5s2-.5 2.7-1.5M7.6 8.2h.01M12.4 8.2h.01" strokeWidth={2} />
    </>
  ),
  heat: (
    <>
      <rect x="3.5" y="3.5" width="13" height="13" rx="2.5" />
      <path d="M3.5 10h13M10 3.5v13" />
      <rect x="10" y="3.5" width="6.5" height="6.5" fill="currentColor" stroke="none" opacity={0.55} />
    </>
  ),
  sound: (
    <>
      <path d="M4 8v4h3l4 3.5v-11L7 8Z" />
      <path d="M13.5 7.5a3.5 3.5 0 0 1 0 5M15.5 5.5a6.4 6.4 0 0 1 0 9" />
    </>
  ),
  mute: (
    <>
      <path d="M4 8v4h3l4 3.5v-11L7 8Z" />
      <path d="m13.5 8 4 4m0-4-4 4" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 10s2.8-5.5 7.5-5.5 7.5 5.5 7.5 5.5-2.8 5.5-7.5 5.5S2.5 10 2.5 10Z" />
      <circle cx="10" cy="10" r="2.4" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M4.2 6.6C3 8 2.5 10 2.5 10s2.8 5.5 7.5 5.5c1.4 0 2.6-.4 3.6-1M8 4.8c.6-.2 1.3-.3 2-.3 4.7 0 7.5 5.5 7.5 5.5s-.6 1.2-1.7 2.5" />
      <path d="m3 3 14 14" />
    </>
  ),
  chevronUp: <path d="m5 12.5 5-5 5 5" />,
  timeline: (
    <>
      <path d="M3 13.5h14" />
      <path d="M6 13.5V10M10 13.5V7M14 13.5v-2.5" />
    </>
  ),
  cube: (
    <>
      <path d="M10 2.75 16.5 6.5v7L10 17.25 3.5 13.5v-7Z" />
      <path d="M3.5 6.5 10 10.25l6.5-3.75M10 10.25v7" />
    </>
  ),
}

export type Route = 'hall' | 'lab' | 'kit'

export function Brand({ route, sub }: { route: Route; sub?: string }) {
  return (
    <header className="brand card">
      <span className="brand__mark">
        <Icon d={route === 'hall' ? icons.aircraft : icons.cube} size={20} />
      </span>
      <div className="brand__text">
        <div className="brand__title">{route === 'hall' ? 'Mashhad Airport' : 'Airport Twin'}</div>
        {route === 'hall' ? <div className="brand__sub" lang="fa" dir="rtl">فرودگاه مشهد · <bdi>MHD</bdi></div> : <div className="brand__sub">{sub}</div>}
      </div>
      <nav className="brand__nav segmented" aria-label="Views">
        <a href="#/hall" className={route === 'hall' ? 'on' : ''} aria-current={route === 'hall' ? 'page' : undefined}>
          Explore
        </a>
        <a href="#/lab" className={route === 'lab' ? 'on' : ''} aria-current={route === 'lab' ? 'page' : undefined}>
          Lab
        </a>
        <a href="#/kit" className={route === 'kit' ? 'on' : ''} aria-current={route === 'kit' ? 'page' : undefined}>
          Kit
        </a>
      </nav>
    </header>
  )
}

export function Tools({ view, children }: { view: (k: ViewCommand['kind']) => void; children?: ReactNode }) {
  return (
    <nav className="tools card" aria-label="View">
      <button onClick={() => view('zoom-in')} aria-label="Zoom in" title="Zoom in">
        <Icon d={icons.plus} />
      </button>
      <button onClick={() => view('zoom-out')} aria-label="Zoom out" title="Zoom out">
        <Icon d={icons.minus} />
      </button>
      <span className="tools__sep" />
      <button onClick={() => view('home')} aria-label="Reset view" title="Reset view">
        <Icon d={icons.home} />
      </button>
      {children && <span className="tools__sep" />}
      {children}
    </nav>
  )
}

export function Row({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="row">
      <span className="row__k">{k}</span>
      <span className="row__v">{v}</span>
    </div>
  )
}
