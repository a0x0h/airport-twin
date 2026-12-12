import { useEffect, type DependencyList, type RefObject } from 'react'
import { uiInsets } from '../scene/shared'

/** Compact (phone and portrait tablet) layout breakpoint, shared by CSS and code. */
export const COMPACT = '(max-width: 1024px)'
export const isCompact = () => typeof window !== 'undefined' && window.matchMedia(COMPACT).matches

/**
 * Measures where an overlay's panels actually are and publishes the free
 * area to the camera (framing and follow-cam). Panels animate, so this
 * follows their real size and calls `onSettle` once they stop moving.
 */
export function useMeasuredInsets(root: RefObject<HTMLDivElement | null>, hidden: boolean, onSettle: () => void, deps: DependencyList) {
  useEffect(() => {
    const measure = () => {
      const el = root.current
      if (!el) return
      const { width: w, height: h } = el.getBoundingClientRect()
      if (hidden) {
        uiInsets.current = { l: 16, r: 16, t: 64, b: 16 }
        return
      }
      const rect = (sel: string) => {
        const r = el.querySelector(sel)?.getBoundingClientRect()
        return r && r.width > 0 && r.height > 0 ? r : undefined
      }
      const brand = rect('.brand')
      const top = rect('.timedock') ?? rect('.command-bar') ?? brand
      const tools = rect('.tools')
      const insp = rect('.insp') ?? rect('.tour')
      const dock = isCompact() ? rect('.dock') : rect('.areas') ?? rect('.dock')
      if (isCompact()) {
        const t = (top?.bottom ?? 60) + 8
        const tour = rect('.tour')
        // In short landscape views the tour sits to the left of the scene.
        if (tour && w >= 640 && h <= 540) {
          uiInsets.current = {
            l: tour.right + 8, r: 12,
            t: Math.min(Math.max(t, (tools?.bottom ?? 0) + 6), h - 144),
            b: insp ? h - insp.top + 8 : 16,
          }
          return
        }
        const bottoms = [insp ? h - insp.top : 0, dock ? h - dock.top : 0, tour ? h - tour.top : 0]
        // Keep a useful frame behind the expanded sheet, even in landscape.
        const b = Math.min(Math.max(16, ...bottoms) + 8, Math.max(16, h - t - h * 0.26))
        uiInsets.current = { l: 12, r: tools && tools.width < w / 4 ? w - tools.left + 8 : 12, t, b }
      } else {
        if (el.classList.contains('workspace')) {
          uiInsets.current = {
            l: 28, r: insp ? w - insp.left + 12 : 28,
            t: (top?.bottom ?? 64) + 12, b: dock ? h - dock.top + 10 : 24,
          }
          return
        }
        const rightEdge = tools?.left ?? insp?.left
        uiInsets.current = { l: 40, r: rightEdge === undefined ? 40 : w - rightEdge + 12, t: (top?.bottom ?? 90) + 12, b: dock ? h - dock.top + 12 : 40 }
      }
    }
    let settle = 0
    const update = () => {
      measure()
      clearTimeout(settle)
      settle = window.setTimeout(onSettle, 180)
    }
    update()
    const ro = new ResizeObserver(update)
    for (const sel of ['.insp', '.command-bar', '.timedock', '.tools', '.dock', '.areas', '.tour']) {
      const el = root.current?.querySelector(sel)
      if (el) ro.observe(el)
    }
    addEventListener('resize', update)
    return () => {
      clearTimeout(settle)
      ro.disconnect()
      removeEventListener('resize', update)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, hidden, ...deps])

  // Leaving the page: stop other views from inheriting these insets.
  useEffect(
    () => () => {
      uiInsets.current = null
    },
    [],
  )
}
