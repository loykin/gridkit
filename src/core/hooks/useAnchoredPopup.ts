import type React from 'react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { placePopup, type PopupAlign, type PopupSide } from '@/core/utils/placePopup'

interface UseAnchoredPopupOptions {
  open: boolean
  anchorRef: React.RefObject<HTMLElement | null>
  popupRef: React.RefObject<HTMLElement | null>
  onClose: () => void
  side: PopupSide
  align: PopupAlign
  offset: number
}

/**
 * Position and dismissal shared by every GridKit popup. The popup stays on screen beside its
 * anchor. A press outside closes it; Escape closes it and returns focus to the anchor.
 */
export function useAnchoredPopup({
  open,
  anchorRef,
  popupRef,
  onClose,
  side,
  align,
  offset,
}: UseAnchoredPopupOptions): React.CSSProperties {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useLayoutEffect(() => {
    if (!open) return
    const update = () => {
      const anchor = anchorRef.current
      const popup = popupRef.current
      if (!anchor || !popup) return
      const next = placePopup(
        anchor.getBoundingClientRect(),
        { width: popup.offsetWidth, height: popup.offsetHeight },
        { width: document.documentElement.clientWidth, height: window.innerHeight },
        { side, align, offset },
      )
      setPosition((prev) => (prev?.top === next.top && prev.left === next.left ? prev : next))
    }

    update()
    const resize = new ResizeObserver(update)
    if (popupRef.current) resize.observe(popupRef.current)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      resize.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, anchorRef, popupRef, side, align, offset])

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (!popupRef.current?.contains(target) && !anchorRef.current?.contains(target)) onCloseRef.current()
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return
      // Captured and stopped here, so a dialog around the grid stays open.
      event.stopPropagation()
      onCloseRef.current()
      anchorRef.current?.focus({ preventScroll: true })
    }
    // Deferred, so the press that opened the popup does not close it.
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handlePointerDown)
      document.addEventListener('keydown', handleKeyDown, true)
    }, 0)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [open, anchorRef, popupRef])

  return position ? { visibility: 'visible', ...position } : { visibility: 'hidden', top: 0, left: 0 }
}
