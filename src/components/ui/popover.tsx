import React, {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'
import { readGridKitVars, sameGridKitVars } from '@/core/utils/readGridKitVars'
import { useAnchoredPopup } from '@/core/hooks/useAnchoredPopup'
import { GRID_Z } from '@/core/stacking'

// ── Context ────────────────────────────────────────────────────────────────────

interface PopoverCtx {
  open: boolean
  setOpen: (v: boolean) => void
  triggerRef: React.RefObject<HTMLElement | null>
}

const Ctx = createContext<PopoverCtx | null>(null)

function useCtx() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('Popover used outside <Popover>')
  return ctx
}

// ── Root ───────────────────────────────────────────────────────────────────────

export interface PopoverProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: React.ReactNode
}

export function Popover({ open: controlled, onOpenChange, children }: PopoverProps) {
  const [internal, setInternal] = useState(false)
  const triggerRef = useRef<HTMLElement>(null)

  const open = controlled !== undefined ? controlled : internal
  const setOpen = useCallback(
    (v: boolean) => {
      if (controlled === undefined) setInternal(v)
      onOpenChange?.(v)
    },
    [controlled, onOpenChange],
  )

  return <Ctx value={{ open, setOpen, triggerRef }}>{children}</Ctx>
}

// ── Trigger ────────────────────────────────────────────────────────────────────

export type TriggerRenderProps = React.HTMLAttributes<HTMLElement> & {
  ref: React.Ref<HTMLElement>
  'aria-expanded': boolean
}

export interface PopoverTriggerProps {
  render?: (props: TriggerRenderProps) => React.ReactElement
  children?: React.ReactNode
  className?: string
}

export function PopoverTrigger({ render, children, className }: PopoverTriggerProps) {
  const { open, setOpen, triggerRef } = useCtx()

  const triggerProps: TriggerRenderProps = {
    ref: triggerRef as React.Ref<HTMLElement>,
    'aria-expanded': open,
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation()
      setOpen(!open)
    },
  }

  if (render) return render(triggerProps)

  const { ref, ...rest } = triggerProps
  return (
    <button
      type="button"
      {...rest}
      ref={ref as React.Ref<HTMLButtonElement>}
      className={cn('gridkit-btn', className)}
    >
      {children}
    </button>
  )
}

// ── Content ────────────────────────────────────────────────────────────────────

export interface PopoverContentProps {
  children: React.ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right'
  align?: 'start' | 'center' | 'end'
  alignOffset?: number
  sideOffset?: number
  className?: string
  style?: React.CSSProperties
}

export function PopoverContent({
  children,
  side = 'bottom',
  align = 'center',
  sideOffset = 4,
  className,
  style,
}: PopoverContentProps) {
  const { open, setOpen, triggerRef } = useCtx()
  const popupRef = useRef<HTMLDivElement>(null)
  const [themeVars, setThemeVars] = useState<React.CSSProperties>({})
  const position = useAnchoredPopup({
    open,
    anchorRef: triggerRef,
    popupRef,
    onClose: () => setOpen(false),
    side,
    align,
    offset: sideOffset,
  })

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return
    const nextThemeVars = readGridKitVars(triggerRef.current)
    setThemeVars((current) => sameGridKitVars(current, nextThemeVars) ? current : nextThemeVars)
  }, [open, triggerRef])

  if (!open) return null

  return createPortal(
    <div
      ref={popupRef}
      className={cn('gridkit-popover-content', className)}
      style={{
        position: 'fixed',
        zIndex: GRID_Z.portal,
        ...themeVars,
        ...position,
        ...style,
      }}
    >
      {children}
    </div>,
    document.body,
  )
}

// ── Header / Title / Description (kept for API compat, simplified) ─────────────

export function PopoverHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('gridkit-popover-header', className)} {...props} />
}

export function PopoverTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return <p className={cn('gridkit-popover-title', className)} {...props} />
}

export function PopoverDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('gridkit-popover-description', className)} {...props} />
}
