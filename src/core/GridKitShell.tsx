import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Table } from '@/core/engine/tanstack/gridKitTable'
import { cn } from '@/lib/utils'
import { DataGridToolbar } from '@/core/controls/DataGridToolbar'
import { useScrollResize } from '@/core/hooks/useScrollResize'
import { CustomScrollbar } from '@/core/table/CustomScrollbar'
import { useGridKitUI } from '@/core/UIAdapterContext'
import type { GridKitClassNames, GridKitHeaderSlot, GridKitScrollbarConfig, GridKitStyles } from '@/types'

type GridKitVisualOverflow = 'clip' | 'visible'

export function resolveContainerHeight(
  height: string | number | 'auto' | undefined,
  maxHeight?: string | number,
  minHeight?: string | number,
): React.CSSProperties {
  const toCSS = (v: string | number) => (typeof v === 'number' ? `${v}px` : v)
  const min = minHeight != null ? { minHeight: toCSS(minHeight) } : {}

  if (height != null && height !== 'auto') {
    return { height: toCSS(height), overflow: 'auto', ...min }
  }
  if (maxHeight != null) {
    return { maxHeight: toCSS(maxHeight), overflow: 'auto', ...min }
  }
  return { ...min }
}

export interface GridKitShellProps<T extends object> {
  wrapperRef: React.RefObject<HTMLDivElement | null>
  containerRef?: React.RefObject<HTMLDivElement | null>
  table: Table<T>
  headerLeft?: GridKitHeaderSlot<T>
  headerRight?: GridKitHeaderSlot<T>
  containerHeight?: string | number | 'auto'
  tableHeight?: string | number | 'auto'
  maxTableHeight?: string | number
  minTableHeight?: string | number
  fillContainer?: boolean
  fillParent?: boolean
  openBottom?: boolean
  /** data-view attribute on the frame element — used for view-specific fill CSS */
  frameView?: 'table' | 'card' | 'list' | 'chat'
  /** Hides the frame before column measurement completes (table view only) */
  frameHidden?: boolean
  /** Additional class applied to the frame (e.g. gridkit-agent-chat-frame) */
  frameExtra?: string
  /** Resolved view-level paint overflow policy. `clip` retains the existing bounded behavior. */
  visualOverflow?: GridKitVisualOverflow
  scrollbar?: GridKitScrollbarConfig
  footer?: ReactNode
  classNames?: GridKitClassNames
  styles?: GridKitStyles
  children: ReactNode
}

export function GridKitShell<T extends object>({
  wrapperRef,
  containerRef,
  table,
  headerLeft,
  headerRight,
  containerHeight,
  tableHeight,
  maxTableHeight,
  minTableHeight,
  fillContainer,
  fillParent,
  openBottom,
  frameView = 'table',
  frameHidden,
  frameExtra,
  visualOverflow,
  scrollbar,
  footer,
  classNames,
  styles,
  children,
}: GridKitShellProps<T>) {
  const { appearance } = useGridKitUI()
  const metrics = appearance?.metrics
  const metricStyle = metrics
    ? ({
        '--gridkit-header-height': metrics.headerHeight != null ? `${metrics.headerHeight}px` : undefined,
        '--gridkit-row-height': metrics.rowHeight != null ? `${metrics.rowHeight}px` : undefined,
        '--gridkit-selection-column-width': metrics.selectionColumnWidth != null
          ? `${metrics.selectionColumnWidth}px`
          : undefined,
        '--gridkit-cell-padding-x': metrics.cellPaddingX != null ? `${metrics.cellPaddingX}px` : undefined,
        '--gridkit-control-height': metrics.controlHeight != null ? `${metrics.controlHeight}px` : undefined,
        '--gridkit-checkbox-size': metrics.checkboxSize != null ? `${metrics.checkboxSize}px` : undefined,
        '--gridkit-footer-height': metrics.footerHeight != null ? `${metrics.footerHeight}px` : undefined,
      } as React.CSSProperties)
    : undefined

  useEffect(() => {
    if (fillParent && fillContainer) {
      console.warn('[GridKit] fillParent and fillContainer were both provided. fillParent takes precedence.')
    }
  }, [fillContainer, fillParent])

  const toolbarFrameRef = useRef<HTMLDivElement | null>(null)
  // Inner frame: the actual scroll/clip container (used by Card/List/Chat virtualization and custom scrollbar)
  const innerFrameRef = useRef<HTMLDivElement | null>(null)
  const footerFrameRef = useRef<HTMLDivElement | null>(null)
  const [fillTableMaxHeight, setFillTableMaxHeight] = useState<number | undefined>()

  const hasToolbar = headerLeft != null || headerRight != null
  const effectiveFillContainer = fillContainer && !fillParent

  useLayoutEffect(() => {
    if (!effectiveFillContainer) {
      setFillTableMaxHeight(undefined)
      return
    }

    const shell = wrapperRef.current
    if (!shell || typeof ResizeObserver === 'undefined') return

    const measure = () => {
      // shell now hugs its content (no forced height:100%), so its own
      // clientHeight can't tell us how much space the parent actually
      // allows. Read the parent's content-box height instead — that's the
      // real ceiling "fillContainer" is meant to fit within. shell sits
      // inside the parent's padding, so parent.clientHeight (which counts
      // both paddings) must have them subtracted, or the budget silently
      // grows by one padding's worth and the frame overflows the parent.
      const parent = shell.parentElement
      let availableHeight = shell.clientHeight
      if (parent) {
        const parentStyle = getComputedStyle(parent)
        const paddingTop = Number.parseFloat(parentStyle.paddingTop) || 0
        const paddingBottom = Number.parseFloat(parentStyle.paddingBottom) || 0
        availableHeight = parent.clientHeight - paddingTop - paddingBottom
      }
      if (availableHeight <= 0) return

      const toolbarHeight = toolbarFrameRef.current?.getBoundingClientRect().height ?? 0
      const footerHeight = footerFrameRef.current?.getBoundingClientRect().height ?? 0
      const childCount = 1 + (toolbarFrameRef.current ? 1 : 0)
      const style = getComputedStyle(shell)
      const gap = Number.parseFloat(style.rowGap || style.gap || '0') || 0
      const totalGap = Math.max(0, childCount - 1) * gap
      // Sources (getBoundingClientRect, clientHeight) round independently; flooring the
      // difference biases the budget down by up to 1px, leaving a phantom sub-pixel
      // overflow inside the frame. Rounding cancels that bias on average.
      const next = Math.round(availableHeight - toolbarHeight - footerHeight - totalGap)

      setFillTableMaxHeight((current) => {
        if (next <= 0) return current
        return current === next ? current : next
      })
    }

    const observer = new ResizeObserver(measure)
    observer.observe(shell.parentElement ?? shell)
    if (toolbarFrameRef.current) observer.observe(toolbarFrameRef.current)
    if (footerFrameRef.current) observer.observe(footerFrameRef.current)
    measure()

    return () => observer.disconnect()
  }, [effectiveFillContainer, footer, headerLeft, headerRight, wrapperRef])

  const fillStyle = effectiveFillContainer && fillTableMaxHeight != null
    // The budget covers the frame's border.
    ? { boxSizing: 'border-box' as const, maxHeight: `${fillTableMaxHeight}px` }
    : undefined

  // Height/max-height go on the outer frame; overflow (from resolveContainerHeight) goes on the inner.
  const { overflow: innerOverflow, ...heightStyle } = resolveContainerHeight(
    containerHeight ?? tableHeight,
    maxTableHeight,
    minTableHeight,
  )

  const outerFrameStyle: React.CSSProperties = effectiveFillContainer
    ? { ...heightStyle, ...fillStyle, ...styles?.frame }
    : { ...heightStyle, ...styles?.frame }

  const innerFrameStyle: React.CSSProperties | undefined =
    innerOverflow || styles?.frameInner
      ? { ...(innerOverflow ? { overflow: innerOverflow as string } : undefined), ...styles?.frameInner }
      : undefined

  const scrollbarMode = scrollbar?.mode ?? 'custom'

  const scrollMetrics = useScrollResize(innerFrameRef, scrollbarMode === 'custom')
  const scrollContainer = (
    <div
      className={cn(
        'gridkit-frame',
        `gridkit-frame-${frameView}`,
        frameExtra,
        classNames?.frame,
        effectiveFillContainer && 'gridkit-frame--fill',
        frameHidden && 'gridkit-frame--hidden',
      )}
      data-view={frameView}
      data-open-bottom={openBottom ? 'true' : undefined}
      style={outerFrameStyle}
    >
      <div
        ref={(node) => {
          innerFrameRef.current = node
          if (containerRef) {
            ;(containerRef as React.MutableRefObject<HTMLDivElement | null>).current = node
          }
        }}
        className={cn('gridkit-frame-inner', 'gridkit-scroll-container', classNames?.frameInner)}
        data-visual-overflow={visualOverflow}
        data-scrollbar={scrollbarMode === 'native' ? undefined : scrollbarMode}
        style={innerFrameStyle}
      >
        {children}
      </div>
    </div>
  )

  return (
    <div
      ref={wrapperRef}
      className={cn(
        'gridkit-shell',
        appearance?.className,
        effectiveFillContainer && 'gridkit-shell--fill',
        classNames?.root,
      )}
      data-fill-parent={fillParent ? 'true' : undefined}
      data-visual-overflow={visualOverflow}
      style={{ ...appearance?.style, ...metricStyle, ...styles?.root }}
    >
      {hasToolbar && (
        <div ref={toolbarFrameRef} className={cn('gridkit-toolbar-frame', classNames?.toolbar)} style={styles?.toolbar}>
          <DataGridToolbar table={table} headerLeft={headerLeft} headerRight={headerRight} />
        </div>
      )}

      <div className="gridkit-table-stack">
        {/* Keep the viewport and its observers mounted when the track changes. */}
        <div className={cn('gridkit-scroll-frame', effectiveFillContainer && 'gridkit-scroll-frame--fill')}
          style={scrollbarMode === 'custom' ? undefined : { display: 'contents' }}>
          {scrollContainer}
          {scrollbarMode === 'custom' && (
            <CustomScrollbar
              metrics={scrollMetrics}
              scrollRef={innerFrameRef}
              direction="vertical"
              size={scrollbar?.size}
              trackClassName={scrollbar?.trackClassName}
              thumbClassName={scrollbar?.thumbClassName}
              style={scrollbar?.trackStyle}
              thumbStyle={scrollbar?.thumbStyle}
            />
          )}
        </div>

        {footer && (
          <div ref={footerFrameRef} className={cn('gridkit-footer', classNames?.footer)} style={styles?.footer}>
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
