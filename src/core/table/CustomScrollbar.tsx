import React, { useLayoutEffect, useRef, useState } from 'react'
import { hasOverflow, useScrollMetric, type ScrollDimensions, type ScrollMetrics } from '@/core/hooks/useScrollResize'
import { cn } from '@/lib/utils'
import { GRID_Z } from '@/core/stacking'

const EXTENTS = {
  vertical: {
    scroll: (d?: ScrollDimensions) => d?.scrollHeight ?? 0,
    client: (d?: ScrollDimensions) => d?.clientHeight ?? 0,
  },
  horizontal: {
    scroll: (d?: ScrollDimensions) => d?.scrollWidth ?? 0,
    client: (d?: ScrollDimensions) => d?.clientWidth ?? 0,
  },
}

interface CustomScrollbarProps {
  metrics: ScrollMetrics
  scrollRef: React.RefObject<HTMLDivElement | null>
  direction: 'vertical' | 'horizontal'
  className?: string
  style?: React.CSSProperties
  size?: number | string
  trackClassName?: string
  thumbClassName?: string
  thumbStyle?: React.CSSProperties
}

export function CustomScrollbar({
  metrics,
  scrollRef,
  direction,
  className,
  style,
  size,
  trackClassName,
  thumbClassName,
  thumbStyle,
}: CustomScrollbarProps) {
  const isV = direction === 'vertical'
  const resolvedSize = size ?? 'var(--gridkit-scrollbar-size)'
  const trackRef = useRef<HTMLDivElement>(null)

  const [offset, setOffset] = useState(0)
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const sync = () => setOffset(isV ? el.scrollTop : el.scrollLeft)
    sync()
    el.addEventListener('scroll', sync, { passive: true })
    return () => el.removeEventListener('scroll', sync)
  }, [scrollRef, isV])

  const scrollSize = useScrollMetric(metrics, EXTENTS[direction].scroll)
  const clientSize = useScrollMetric(metrics, EXTENTS[direction].client)
  // Ignore rounding at the fill boundary.
  const visible = hasOverflow(scrollSize, clientSize)
  const thumbFrac = visible ? clientSize / scrollSize : 1
  const thumbStart = visible ? Math.min(Math.max(0, offset / scrollSize), 1 - thumbFrac) : 0
  const thumbEnd = thumbStart + thumbFrac

  const handleThumbMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    const el = scrollRef.current
    if (!el) return

    const startMouse = isV ? e.clientY : e.clientX
    const startScroll = isV ? el.scrollTop : el.scrollLeft

    const onMove = (e: MouseEvent) => {
      const el = scrollRef.current
      const track = trackRef.current
      if (!el || !track) return

      const trackPx = isV ? track.clientHeight : track.clientWidth
      const thumbPx = trackPx * thumbFrac
      const delta = (isV ? e.clientY : e.clientX) - startMouse
      const maxScroll = isV ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth
      const scrollDelta = (delta / (trackPx - thumbPx)) * maxScroll

      if (isV) el.scrollTop = startScroll + scrollDelta
      else el.scrollLeft = startScroll + scrollDelta
    }

    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const handleTrackClick = (e: React.MouseEvent) => {
    const track = trackRef.current
    const el = scrollRef.current
    if (!track || !el) return

    const rect = track.getBoundingClientRect()
    const clickFrac = isV
      ? (e.clientY - rect.top) / rect.height
      : (e.clientX - rect.left) / rect.width

    const targetFrac = Math.max(0, Math.min(1, (clickFrac - thumbFrac / 2) / (1 - thumbFrac)))
    const maxScroll = isV ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth

    if (isV) el.scrollTop = targetFrac * maxScroll
    else el.scrollLeft = targetFrac * maxScroll
  }

  return (
    <div
      ref={trackRef}
      onClick={handleTrackClick}
      className={cn('gridkit-scrollbar-track', !visible && 'hidden', className, trackClassName)}
      style={isV
        ? { position: 'absolute', top: 0, right: 0, bottom: 0, width: resolvedSize, zIndex: GRID_Z.scrollbar, ...style }
        : { position: 'relative', flex: '0 0 auto', height: resolvedSize, zIndex: GRID_Z.scrollbar, ...style }}
    >
      <div
        className={cn('gridkit-scrollbar-thumb', thumbClassName)}
        onMouseDown={handleThumbMouseDown}
        onClick={(e) => e.stopPropagation()}
        style={
          isV
            ? { top: `${thumbStart * 100}%`, bottom: `${(1 - thumbEnd) * 100}%`, left: 2, right: 2, ...thumbStyle }
            : { left: `${thumbStart * 100}%`, right: `${(1 - thumbEnd) * 100}%`, top: 2, bottom: 2, ...thumbStyle }
        }
      />
    </div>
  )
}
