import { useCallback, useLayoutEffect, useMemo, useRef } from 'react'
import { measureElement, observeElementOffset, observeElementRect, useVirtualizer, type Virtualizer } from '@tanstack/react-virtual'

type RowVirtualizer = Virtualizer<HTMLDivElement, Element>

interface UseRowVirtualizerOptions<T> {
  rows: T[]
  itemKey?: (row: T) => string
  containerRef: React.RefObject<HTMLDivElement | null>
  onViewportResize?: () => void
  initialHeight?: number
  gap?: number
  estimateSize: number
  overscan?: number
  enabled: boolean
}

// Opt-in list and card views share the shell's viewport boundaries.
export function virtualViewport(
  height: string | number | undefined,
  maxHeight: string | number | undefined,
  fill: boolean | undefined,
) {
  return {
    bounded: !!fill || (height != null && height !== 'auto') || maxHeight != null,
    initialHeight: typeof height === 'number' ? height : typeof maxHeight === 'number' ? maxHeight : 480,
  }
}

export function useRowVirtualizer<T extends { id: string }>({
  rows,
  itemKey,
  containerRef,
  onViewportResize,
  initialHeight = 0,
  gap = 0,
  estimateSize,
  overscan = 10,
  enabled,
}: UseRowVirtualizerOptions<T>) {
  const count = rows.length
  const virtual = enabled && count > 0
  // TanStack invalidates unmeasured offsets on a key function change. Keep
  // the values stable so measured rows survive a change of estimate.
  const measurement = useMemo(() => ({
    estimateSize: () => estimateSize,
    getItemKey: (index: number) => {
      const row = rows[index]!
      return itemKey?.(row) ?? row.id
    },
  }), [rows, itemKey, estimateSize])

  // GridKit only reads whether the viewport is at its real end, including padding and the
  // loader. TanStack is the only writer: it decides from its live distance whether to follow.
  const atEnd = useRef(false)
  const observeOffset = useCallback<RowVirtualizer['options']['observeElementOffset']>(
    (instance, notify) => observeElementOffset(instance, (offset, scrolling) => {
      const el = instance.scrollElement
      if (scrolling && el) {
        const limit = el.scrollHeight - el.clientHeight
        const reached = limit > 1 && el.scrollTop >= limit - 1
        if (reached !== atEnd.current) {
          atEnd.current = reached
          // A scroll within the mounted range does not render. Release at once.
          instance.setOptions({ ...instance.options, anchorTo: reached ? 'end' : 'start' })
        }
      }
      notify(offset, scrolling)
    }), [])

  // With an end anchor TanStack re-anchors by key when the edges change. A sort or
  // a new page is not a measurement, so render those with the start anchor.
  const edge = virtual ? JSON.stringify([count, measurement.getItemKey(0), measurement.getItemKey(count - 1)]) : ''
  const edges = useRef(edge)
  const virtualizer = useVirtualizer({
    count,
    anchorTo: atEnd.current && edges.current === edge ? 'end' : 'start',
    ...measurement,
    getScrollElement: () => containerRef.current,
    observeElementOffset: observeOffset,
    observeElementRect: (instance, notify) => observeElementRect(instance, rect => {
      onViewportResize?.()
      notify(rect)
    }),
    overscan,
    gap,
    // Keep fractional heights. Rounding each row shifts the window as its
    // first index changes, even when the rows all have the same height.
    measureElement: (node, entry, instance) =>
      entry?.borderBoxSize?.[0]?.blockSize ?? measureElement(node, entry, instance),
    initialRect: { width: 0, height: initialHeight },
    enabled: virtual,
  })

  useLayoutEffect(() => {
    edges.current = edge
    if (!virtual) atEnd.current = false
  })

  return { virtual, virtualizer }
}

// Position the whole window once. Mounted siblings flow together while
// estimates are replaced by measurements.
export function virtualWindow(virtualizer: RowVirtualizer) {
  const { count, initialRect, estimateSize, overscan, getItemKey } = virtualizer.options
  const items = virtualizer.getVirtualItems()
  const fallbackCount = initialRect.height > 0
    ? Math.min(count, Math.ceil(initialRect.height / estimateSize(0)) + overscan)
    : 0
  const style: React.CSSProperties = {
    boxSizing: 'border-box',
    height: virtualizer.getTotalSize(),
    paddingTop: items[0]?.start ?? 0,
    flexShrink: 0,
  }
  return {
    entries: items.length ? items : Array.from({ length: fallbackCount }, (_, index) => ({ index, key: getItemKey(index) })),
    style,
  }
}
