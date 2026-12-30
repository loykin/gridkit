import React, { useLayoutEffect, useRef, useState } from 'react'
import { hasOverflow, useScrollMetric, type ScrollDimensions, type ScrollMetrics } from '@/core/hooks/useScrollResize'
import { cn } from '@/lib/utils'
import { GRID_Z } from '@/core/stacking'

// Long content would shrink the thumb to a few pixels. 18px is the macOS minimum.
const MIN_THUMB_PX = 18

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
  // The one place that sizes the thumb. CSS resolves it against the track, so the position below and
  // the drag and click handlers all use the rendered size.
  const thumbSize = `min(100%, max(${MIN_THUMB_PX}px, ${visible ? (clientSize / scrollSize) * 100 : 100}%))`
  const progress = visible ? Math.min(Math.max(0, offset / (scrollSize - clientSize)), 1) : 0
  const thumbStart = `calc((100% - ${thumbSize}) * ${progress})`

  const handleThumbMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    const el = scrollRef.current
    const thumb = e.currentTarget as HTMLElement
    if (!el) return

    const startMouse = isV ? e.clientY : e.clientX
    const startScroll = isV ? el.scrollTop : el.scrollLeft

    const onMove = (e: MouseEvent) => {
      const el = scrollRef.current
      const track = trackRef.current
      if (!el || !track) return

      const travel = isV ? track.clientHeight - thumb.offsetHeight : track.clientWidth - thumb.offsetWidth
      if (travel <= 0) return
      const delta = (isV ? e.clientY : e.clientX) - startMouse
      const maxScroll = isV ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth
      const scrollDelta = (delta / travel) * maxScroll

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

    // Centre the thumb on the click.
    const rect = track.getBoundingClientRect()
    const thumb = (track.firstElementChild as HTMLElement).getBoundingClientRect()
    const [click, size, length] = isV
      ? [e.clientY - rect.top, thumb.height, rect.height]
      : [e.clientX - rect.left, thumb.width, rect.width]
    if (length <= size) return
    const targetFrac = Math.max(0, Math.min(1, (click - size / 2) / (length - size)))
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
            ? { top: thumbStart, height: thumbSize, left: 2, right: 2, ...thumbStyle }
            : { left: thumbStart, width: thumbSize, top: 2, bottom: 2, ...thumbStyle }
        }
      />
    </div>
  )
}
