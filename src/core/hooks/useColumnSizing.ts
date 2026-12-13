import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ColumnSizingState, Table } from '@/core/engine/tanstack/gridKitTable'
import { distributeFlexWidth, renderedWidth } from '@/core/engine/tanstack/flexWidth'
import type { ColumnSizingMode } from '@/types'

interface UseColumnSizingOptions<T extends object> {
  /**
   * The table whose columns are sized. Widths are computed from its resolved leaf
   * columns, so column ids, hidden columns and default column options match what
   * TanStack renders. Set after the table is created; measure() runs after render.
   */
  tableRef: React.RefObject<Table<T> | null>
  containerRef: React.RefObject<HTMLDivElement | null>
  mode: ColumnSizingMode
  initialSizing?: ColumnSizingState
}

interface SizingState {
  sizing: ColumnSizingState
  isSized: boolean
}

/**
 * Row count threshold above which the virtualizer is automatically enabled,
 * when the table has a fixed height (tableHeight is set).
 */
export const VIRTUAL_THRESHOLD = 100

export function useColumnSizing<T extends object>({
  tableRef,
  containerRef,
  mode,
  initialSizing,
}: UseColumnSizingOptions<T>) {
  const userResized = useRef(new Set<string>())
  const lastComputed = useRef<ColumnSizingState>({})
  const lastContainerWidth = useRef<number>(0)
  const lastFlexFixedWidth = useRef<number | null>(null)
  const lastLayout = useRef<Map<string, string> | null>(null)
  const lastVisible = useRef<string | null>(null)
  const hasSized = useRef(false)
  const [state, setState] = useState<SizingState>(() => {
    if (initialSizing && Object.keys(initialSizing).length > 0) {
      // Mark externally provided columns as user-resized so measure() won't overwrite them
      for (const colId of Object.keys(initialSizing)) {
        userResized.current.add(colId)
      }
      return { sizing: initialSizing, isSized: false }
    }
    return { sizing: {}, isSized: false }
  })

  // Expose a setSizing that matches Dispatch<SetStateAction<ColumnSizingState>>
  // so TanStack's onColumnSizingChange can call it directly. TanStack passes the whole
  // sizing state, including widths measure() computed, so only the columns whose width
  // actually changes become user-sized; the others keep following flex and auto sizing.
  const setSizing: React.Dispatch<React.SetStateAction<ColumnSizingState>> = useCallback(
    (updater) => {
      setState((prev) => ({
        ...prev,
        sizing: (() => {
          const next = typeof updater === 'function' ? updater(prev.sizing) : updater
          for (const [colId, width] of Object.entries(next)) {
            if (prev.sizing[colId] !== width) userResized.current.add(colId)
          }
          return next
        })(),
      }))
    },
    [],
  )

  // Stable refs so measure() doesn't need to re-subscribe ResizeObserver
  const modeRef = useRef(mode)
  modeRef.current = mode
  const sizingRef = useRef(state.sizing)
  sizingRef.current = state.sizing

  /**
   * Measure rendered cells via DOM (AG Grid style).
   * Called after each render by DataGridTableView (via onMeasureColumns prop).
   *
   * For 'auto' mode: reads scrollWidth of [data-col-id] cells.
   *   - scrollWidth > offsetWidth  →  content is truncated, column should be wider
   *   - Columns only grow, never shrink (maxSeen tracking)
   *
   * For 'flex' mode: distributes remaining container width proportionally.
   * For 'fixed' mode: marks isSized without changing widths.
   */
  const measure = useCallback(() => {
    const container = containerRef.current
    const table = tableRef.current
    if (!container || !table) return

    const containerWidth = container.clientWidth
    if (containerWidth === 0) return
    const prevContainerWidth = lastContainerWidth.current
    lastContainerWidth.current = containerWidth

    const allColumns = table.getAllLeafColumns()
    const visibleColumns = table.getVisibleLeafColumns()

    const previousSizing = sizingRef.current
    const currentSizing: ColumnSizingState = { ...previousSizing }
    const m = modeRef.current

    // ── Detect column-definition changes (flex/pin toggles, size/min/max edits) ──
    // A column's own size/flex/minWidth/maxWidth/autoSize can change at runtime
    // (e.g. toggling flex or pin from a menu) without the component remounting.
    // Drop that column's cached width so it gets recomputed below instead of
    // being stuck with a value measured under the old definition.
    const layout = new Map(
      allColumns.map(({ id, columnDef: col }) => [
        id,
        JSON.stringify([col.size, col.meta?.flex, col.meta?.minWidth, col.meta?.maxWidth, col.meta?.autoSize]),
      ]),
    )
    const layoutChanged =
      lastLayout.current !== null &&
      JSON.stringify([...lastLayout.current]) !== JSON.stringify([...layout])
    if (layoutChanged) {
      for (const [id, definition] of lastLayout.current!) {
        if (layout.get(id) === definition) continue
        delete currentSizing[id]
        delete lastComputed.current[id]
        userResized.current.delete(id)
      }
    }
    lastLayout.current = layout

    // Hiding or showing a column changes the space left for flex columns, but must
    // not drop cached widths: a hidden column keeps its width for when it returns.
    const visibleKey = visibleColumns.map((column) => column.id).join('\u0000')
    const visibilityChanged = lastVisible.current !== null && lastVisible.current !== visibleKey
    lastVisible.current = visibleKey

    // ── Detect user drag-overrides ─────────────────────────────────────────
    for (const [colId, currentSize] of Object.entries(currentSizing)) {
      const computed = lastComputed.current[colId]
      if (computed !== undefined && computed !== currentSize) {
        userResized.current.add(colId)
      }
    }

    const newSizing: ColumnSizingState = {}

    // ── Auto mode: DOM-based measurement ──────────────────────────────────
    // Reads scrollWidth of rendered [data-col-id] cells.
    // scrollWidth returns actual content width even for overflow:hidden elements,
    // so we can detect truncated content without canvas measurement.
    if (m === 'auto') {
      const cells = container.querySelectorAll<HTMLElement>('[data-col-id]')
      cells.forEach((cell) => {
        const colId = cell.dataset.colId
        if (!colId || userResized.current.has(colId)) return
        const w = cell.scrollWidth
        // Only expand, never shrink — take max of current and measured
        const current = newSizing[colId] ?? currentSizing[colId] ?? 0
        if (w > current) newSizing[colId] = w
      })
    }

    // ── Flex columns: distribute remaining space ───────────────────────────
    const flexColumns = visibleColumns.filter((column) => column.columnDef.meta?.flex != null)
    if (flexColumns.length > 0) {
      const containerWidthChanged = Math.abs(containerWidth - prevContainerWidth) > 1
      const anyUserResized = flexColumns.some((column) => userResized.current.has(column.id))

      const freeColumns = flexColumns.filter((column) => !userResized.current.has(column.id))
      const fixedWidth = visibleColumns
        .filter((column) => column.columnDef.meta?.flex == null)
        .reduce((sum, { id, columnDef }) => {
          const colDefSize = typeof columnDef.size === 'number' ? columnDef.size : 150
          return sum + renderedWidth(columnDef, newSizing[id] ?? currentSizing[id] ?? colDefSize)
        }, 0)
      const userResizedFlexWidth = flexColumns
        .filter((column) => userResized.current.has(column.id))
        .reduce((sum, { id, columnDef }) => sum + renderedWidth(columnDef, currentSizing[id] ?? 0), 0)
      const fixedWidthChanged =
        lastFlexFixedWidth.current !== null && lastFlexFixedWidth.current !== fixedWidth
      const layoutOrVisibilityChanged = layoutChanged || visibilityChanged

      if (anyUserResized && !containerWidthChanged && !layoutOrVisibilityChanged) {
        // User manually resized a flex column and container unchanged: freeze flex sizes.
      } else if (!containerWidthChanged && hasSized.current && !fixedWidthChanged && !layoutOrVisibilityChanged) {
        // Container unchanged and fixed column sizes stable: skip redistribution.
      } else {
        lastFlexFixedWidth.current = fixedWidth
        const availableWidth = Math.max(0, containerWidth - fixedWidth - userResizedFlexWidth)
        const widths = distributeFlexWidth(
          freeColumns.map((column) => column.columnDef),
          availableWidth,
        )
        freeColumns.forEach((column) => {
          const width = widths.get(column.columnDef)
          if (width !== undefined) newSizing[column.id] = width
        })
      }
    }

    // Compare against the full next sizing (current + new) vs. the sizing this hook
    // started the pass with, so removals from the layout-change cleanup above
    // (not just additions from newSizing) are reflected in the committed state.
    const nextSizing: ColumnSizingState = { ...currentSizing, ...newSizing }
    const sizingChanged =
      Object.keys(nextSizing).length !== Object.keys(previousSizing).length ||
      Object.entries(nextSizing).some(([id, width]) => previousSizing[id] !== width)
    const firstTime = !hasSized.current

    if (sizingChanged || firstTime) {
      if (sizingChanged) {
        Object.assign(lastComputed.current, newSizing)
        sizingRef.current = nextSizing
      }
      if (firstTime) hasSized.current = true
      setState((prev) => ({
        sizing: sizingChanged ? nextSizing : prev.sizing,
        isSized: true,
      }))
    }
  }, [containerRef, tableRef])

  // ── ResizeObserver: container width changes (debounced) ────────────────
  const roTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const width = entry.contentRect.width
      if (width === 0 || Math.abs(width - lastContainerWidth.current) < 1) return
      if (roTimerRef.current) clearTimeout(roTimerRef.current)
      roTimerRef.current = setTimeout(measure, 150)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      if (roTimerRef.current) clearTimeout(roTimerRef.current)
    }
  }, [measure, containerRef])

  const resetSizing = useCallback(() => {
    userResized.current.clear()
    lastComputed.current = {}
    lastContainerWidth.current = 0
    lastFlexFixedWidth.current = null
    lastLayout.current = null
    lastVisible.current = null
    sizingRef.current = {}
    hasSized.current = false
    setState({ sizing: {}, isSized: false })
    measure()
  }, [measure])

  // Widths the user set (drag, initialSizing, restored state). Persist these, not the
  // computed flex/auto widths: restoring a computed width would pin the column to it.
  const userSizingRef = useRef<ColumnSizingState>({})
  const userSizing: ColumnSizingState = {}
  for (const [colId, width] of Object.entries(state.sizing)) {
    if (userResized.current.has(colId)) userSizing[colId] = width
  }
  const previousUserSizing = userSizingRef.current
  const userSizingChanged =
    Object.keys(userSizing).length !== Object.keys(previousUserSizing).length ||
    Object.entries(userSizing).some(([colId, width]) => previousUserSizing[colId] !== width)
  if (userSizingChanged) userSizingRef.current = userSizing

  return {
    sizing: state.sizing,
    userSizing: userSizingRef.current,
    isSized: state.isSized,
    setSizing,
    resetSizing,
    measure,
  }
}
