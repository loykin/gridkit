import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { GRID_Z } from '@/core/stacking'

interface CustomScrollbarProps {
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

  // Refs for drag calculations (avoid stale closures)
  const scrollSizeRef = useRef(0)
  const clientSizeRef = useRef(0)

  // thumbStart/thumbEnd are fractions of track (0..1)
  const [thumbStart, setThumbStart] = useState(0)
  const [thumbEnd, setThumbEnd] = useState(1)

  const sync = useCallback(() => {
    const el = scrollRef.current
    if (!el) return

    const scrollPos = isV ? el.scrollTop : el.scrollLeft
    const scrollSize = isV ? el.scrollHeight : el.scrollWidth
    const clientSize = isV ? el.clientHeight : el.clientWidth

    scrollSizeRef.current = scrollSize
    clientSizeRef.current = clientSize

    // Sub-pixel/rounding error from fill-height layout can leave a few px of
    // technically-real but functionally-meaningless overflow; ignore it so the
    // thumb doesn't render as a permanently "full" bar with nothing to scroll.
    const OVERFLOW_EPSILON_PX = 2
    if (scrollSize <= clientSize + OVERFLOW_EPSILON_PX) {
      setThumbStart(0)
      setThumbEnd(1)
      return
    }

    setThumbStart(scrollPos / scrollSize)
    setThumbEnd((scrollPos + clientSize) / scrollSize)
     
  }, [scrollRef, isV])

  // Sync immediately on mount (layout effect avoids flash)
  useLayoutEffect(() => {
    sync()
  }, [sync])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return

    el.addEventListener('scroll', sync, { passive: true })

    const ro = new ResizeObserver(sync)
    ro.observe(el)
    // Also observe first child so virtualizer total-height changes are detected
    if (el.firstElementChild) ro.observe(el.firstElementChild)

    return () => {
      el.removeEventListener('scroll', sync)
      ro.disconnect()
    }
  }, [scrollRef, sync])

  const thumbFrac = thumbEnd - thumbStart
  const visible = thumbFrac < 0.9999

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
      const maxScroll = scrollSizeRef.current - clientSizeRef.current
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
    const maxScroll = scrollSizeRef.current - clientSizeRef.current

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
