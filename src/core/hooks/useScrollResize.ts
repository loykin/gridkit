import { useCallback, useLayoutEffect, useRef, useState } from 'react'

export function hasOverflow(scrollSize: number, clientSize: number) {
  return scrollSize > clientSize + 2
}

export interface ScrollDimensions {
  /** Unrounded content width. clientWidth rounds, which leaves a sub-pixel gap beside filled columns. */
  width: number
  clientWidth: number
  clientHeight: number
  scrollWidth: number
  scrollHeight: number
}

export interface ScrollMetrics {
  get: () => ScrollDimensions | undefined
  set: (next: ScrollDimensions) => void
  subscribe: (listener: () => void) => () => void
}

function createScrollMetrics(): ScrollMetrics {
  let current: ScrollDimensions | undefined
  const listeners = new Set<() => void>()
  return {
    get: () => current,
    set: next => {
      if (current && (Object.keys(next) as (keyof ScrollDimensions)[]).every(key => current![key] === next[key])) return
      current = next
      listeners.forEach(listener => listener())
    },
    subscribe: listener => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}

/**
 * Renders the caller only when the selected value changes. Row measurement changes scrollHeight on
 * almost every scroll step, so only the tracks may read it. `select` must be a stable function.
 */
export function useScrollMetric<R extends number | boolean | undefined>(
  metrics: ScrollMetrics,
  select: (dimensions: ScrollDimensions | undefined) => R,
): R {
  const [value, setValue] = useState(() => select(metrics.get()))
  // A layout effect, so the first measurement renders before paint.
  useLayoutEffect(() => {
    const update = () => setValue(select(metrics.get()))
    update()
    return metrics.subscribe(update)
  }, [metrics, select])
  return value
}

// One observer and one snapshot per viewport, shared by the layout and both tracks. Scroll
// position stays local to each track.
export function useScrollResize(ref: React.RefObject<HTMLElement | null>, enabled = true): ScrollMetrics {
  const [metrics] = useState(createScrollMetrics)
  const observer = useRef<ResizeObserver | null>(null)
  const observed = useRef(new Set<Element>())
  const sync = useCallback(() => {
    const el = ref.current
    if (!el) return
    const { clientWidth, clientHeight, scrollWidth, scrollHeight } = el
    const width = Number.parseFloat(getComputedStyle(el).width) || clientWidth
    metrics.set({ width, clientWidth, clientHeight, scrollWidth, scrollHeight })
  }, [ref, metrics])

  useLayoutEffect(() => {
    if (!enabled || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(sync)
    observer.current = ro
    const targets = observed.current
    return () => {
      ro.disconnect()
      observer.current = null
      targets.clear()
    }
  }, [enabled, sync])

  // Beside virtual content observe the viewport alone. TanStack renders inside its own
  // ResizeObserver delivery, and that render can also resize the loader; an observed loader
  // would then miss the delivery. Its size only changes in a commit, and every commit syncs.
  useLayoutEffect(() => {
    const viewport = ref.current
    if (!enabled || !viewport) return
    const ro = observer.current
    if (ro) {
      const children = Array.from(viewport.children)
      const virtual = children.some(node => node.getAttribute('data-virtualized') === 'true')
      const wanted = new Set<Element>(virtual ? [viewport] : [viewport, ...children])
      const targets = observed.current
      for (const node of targets) {
        if (wanted.has(node)) continue
        ro.unobserve(node)
        targets.delete(node)
      }
      for (const node of wanted) {
        if (targets.has(node)) continue
        ro.observe(node)
        targets.add(node)
      }
    }
    sync()
  })
  return metrics
}
