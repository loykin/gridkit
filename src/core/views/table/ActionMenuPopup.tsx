import type React from 'react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useAnchoredPopup } from '@/core/hooks/useAnchoredPopup'
import { GRID_Z } from '@/core/stacking'

interface ActionMenuPopupProps {
  anchorRef: React.RefObject<HTMLElement | null>
  onClose: () => void
  children: React.ReactNode
}

export function ActionMenuPopup({ anchorRef, onClose, children }: ActionMenuPopupProps) {
  const popupRef = useRef<HTMLDivElement>(null)
  const position = useAnchoredPopup({
    open: true,
    anchorRef,
    popupRef,
    onClose,
    side: 'bottom',
    align: 'end',
    offset: 4,
  })

  useEffect(() => {
    const firstItem = popupRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')
    firstItem?.focus({ preventScroll: true })
  }, [])

  return createPortal(
    <div
      ref={popupRef}
      role="menu"
      className="gridkit-action-menu"
      style={{ position: 'fixed', zIndex: GRID_Z.portal, outline: 'none', ...position }}
    >
      {children}
    </div>,
    document.body,
  )
}
