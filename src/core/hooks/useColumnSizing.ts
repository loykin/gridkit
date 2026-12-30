import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  /** Widths the user set: a drag, `columnSizing`, restored state. These win and are persisted. */
  user: ColumnSizingState
  /** Content widths measured in `auto` mode. They only grow, so a column does not jitter while rows scroll. */
  measured: ColumnSizingState
  /** Flex widths as if the user had resized nothing, recomputed on every measure. */
  flex: ColumnSizingState
  isSized: boolean
}

/**
 * Row count threshold above which the virtualizer is automatically enabled,
 * when the table has a fixed height (tableHeight is set).
 */
export const VIRTUAL_THRESHOLD = 100

/** TanStack's default column size, used when a column sets neither a width nor `size`. */
const DEFAULT_COLUMN_SIZE = 150

/** The sizing state TanStack renders: user widths over flex widths over measured widths. */
function mergeSizing({ user, measured, flex }: SizingState): ColumnSizingState {
  return { ...measured, ...flex, ...user }
}

function without(sizing: ColumnSizingState, id: string): ColumnSizingState {
  const { [id]: _removed, ...rest } = sizing
  return rest
}

function sameSizing(a: ColumnSizingState, b: ColumnSizingState): boolean {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((id) => a[id] === b[id])
}

/**
 * The width a cell needs to show its content uncut. A cell's scrollWidth counts content
 * that overflows the cell, but not content an inner element clips itself (CellText, or
 * any `overflow: hidden` / ellipsis wrapper in a custom cell), so add the widest such cut.
 */
function contentWidth(cell: HTMLElement): number {
  let clipped = 0
  for (const el of cell.querySelectorAll<HTMLElement>('*')) {
    const cut = el.scrollWidth - el.clientWidth
    if (cut <= clipped) continue
    if (getComputedStyle(el).overflowX !== 'visible') clipped = cut
  }
  return cell.scrollWidth + clipped
}

/**
 * Where a column's width comes from, unless the user set it:
 * - `fixed` mode: its `size` for every column (`meta.flex` and `meta.autoSize` are ignored)
 * - a `meta.flex` column: a share of the container width the other columns' own widths leave
 * - `auto` mode, or `meta.autoSize`: its rendered content (grow-only)
 * - otherwise: its `size`
 */
function widthSource(
  columnDef: { meta?: { flex?: unknown; autoSize?: unknown } },
  mode: ColumnSizingMode,
): 'size' | 'flex' | 'content' {
  if (mode === 'fixed') return 'size'
  if (columnDef.meta?.flex != null) return 'flex'
  if (mode === 'auto' || columnDef.meta?.autoSize) return 'content'
  return 'size'
}

/** The parts of a column definition that decide its width. */
function sizingDefinition(columnDef: {
  size?: number
  minSize?: number
  maxSize?: number
  meta?: { flex?: unknown; autoSize?: unknown }
}): string {
  const { meta } = columnDef
  return JSON.stringify([columnDef.size, columnDef.minSize, columnDef.maxSize, meta?.flex, meta?.autoSize])
}

/**
 * Column widths for the table view. The state keeps what each width comes from (see
 * `SizingState`); everything else is derived. Flex widths are a function of the container
 * width, the visible columns and their unresized widths, so measure() recomputes
 * them each time and commits only when they change. The only width history kept is the
 * grow-only `measured` map and each column's sizing definition, whose change drops that
 * column's user and measured widths so the new definition takes effect.
 */
export function useColumnSizing<T extends object>({
  tableRef,
  containerRef,
  mode,
  initialSizing,
}: UseColumnSizingOptions<T>) {
  const [state, setState] = useState<SizingState>(() => ({
    user: initialSizing ?? {},
    measured: {},
    flex: {},
    isSized: false,
  }))
  const stateRef = useRef(state)
  stateRef.current = state
  const modeRef = useRef(mode)
  modeRef.current = mode
  const definitions = useRef<Map<string, string> | null>(null)

  const sizing = useMemo(() => mergeSizing(state), [state])

  // TanStack's onColumnSizingChange and state restore call this with the whole sizing
  // state, computed widths included. A column whose width changes becomes user-sized; a
  // column that is left out (resetSize, resetColumnSizing) drops its user width.
  const setSizing: React.Dispatch<React.SetStateAction<ColumnSizingState>> = useCallback((updater) => {
    setState((prev) => {
      const current = mergeSizing(prev)
      const next = typeof updater === 'function' ? updater(current) : updater
      const user: ColumnSizingState = {}
      for (const [id, width] of Object.entries(next)) {
        if (id in prev.user || current[id] !== width) user[id] = width
      }
      return sameSizing(user, prev.user) ? prev : { ...prev, user }
    })
  }, [])

  /**
   * Recomputes measured and flex widths. DataGridTableView calls it after each render,
   * before paint, and a ResizeObserver calls it when the container width changes.
   * Each column's width comes from widthSource(): content-fitted columns measure each
   * `[data-col-id]` cell's content and grow when it is cut off; flex columns share the
   * container width the other columns leave before any user resize.
   */
  const measure = useCallback(() => {
    const container = containerRef.current
    const table = tableRef.current
    if (!container || !table) return
    const containerWidth = container.clientWidth
    if (containerWidth === 0) return

    const prev = stateRef.current
    let user = prev.user
    let measured = prev.measured

    // A column whose sizing definition changed (flex or pin toggled from a menu, size
    // edited) loses the widths it had under the old definition.
    const nextDefinitions = new Map(
      table.getAllLeafColumns().map((column) => [column.id, sizingDefinition(column.columnDef)]),
    )
    if (definitions.current) {
      for (const [id, definition] of definitions.current) {
        if (nextDefinitions.get(id) === definition) continue
        if (id in user) user = without(user, id)
        if (id in measured) measured = without(measured, id)
      }
    }
    definitions.current = nextDefinitions

    const sourceOf = (column: { columnDef: Parameters<typeof widthSource>[0] }) =>
      widthSource(column.columnDef, modeRef.current)

    const fitted = new Set(
      table
        .getAllLeafColumns()
        .filter((column) => sourceOf(column) === 'content')
        .map((column) => column.id),
    )
    // A column that is no longer content-fitted (mode or definition changed) drops its measurement.
    for (const id of Object.keys(measured)) {
      if (!fitted.has(id)) measured = without(measured, id)
    }
    if (fitted.size > 0) {
      const grown: ColumnSizingState = {}
      container.querySelectorAll<HTMLElement>('[data-col-id]').forEach((cell) => {
        const id = cell.dataset.colId
        if (!id || !fitted.has(id) || id in user) return
        const width = contentWidth(cell)
        // scrollWidth includes unused space. Only a cut proves that the content
        // needs more width, otherwise fill-last would become a permanent minimum.
        if (width <= cell.clientWidth) return
        if (width > (grown[id] ?? measured[id] ?? 0)) grown[id] = width
      })
      if (Object.keys(grown).length > 0) measured = { ...measured, ...grown }
    }

    const visibleColumns = table.getVisibleLeafColumns()
    const isFlex = (column: (typeof visibleColumns)[number]) => sourceOf(column) === 'flex'
    // User widths are left out on purpose: resizing one column must not resize the others.
    // A wider column makes the row scroll, a narrower one leaves space at the end.
    const widthOf = ({ id, columnDef }: (typeof visibleColumns)[number]) =>
      renderedWidth(columnDef, measured[id] ?? columnDef.size ?? DEFAULT_COLUMN_SIZE)
    const flexColumns = visibleColumns.filter(isFlex)
    const takenWidth = visibleColumns
      .filter((column) => !isFlex(column))
      .reduce((sum, column) => sum + widthOf(column), 0)
    const shares = distributeFlexWidth(
      flexColumns.map((column) => column.columnDef),
      Math.max(0, containerWidth - takenWidth),
    )
    const flex: ColumnSizingState = {}
    for (const column of flexColumns) flex[column.id] = shares.get(column.columnDef)!

    const next: SizingState = {
      user: sameSizing(user, prev.user) ? prev.user : user,
      measured: sameSizing(measured, prev.measured) ? prev.measured : measured,
      flex: sameSizing(flex, prev.flex) ? prev.flex : flex,
      isSized: true,
    }
    const changed = (Object.keys(next) as (keyof SizingState)[]).some((key) => next[key] !== prev[key])
    if (!changed) return
    stateRef.current = next
    setState(next)
  }, [containerRef, tableRef])

  // Container width changes, debounced: rows can reflow the container many times in a row.
  useEffect(() => {
    if (mode === 'fixed') return
    const el = containerRef.current
    if (!el) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const ro = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(measure, 150)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      clearTimeout(timer)
    }
  }, [measure, containerRef, mode])

  return {
    sizing,
    /** The user-set subset of `sizing`; state persistence saves this. */
    userSizing: state.user,
    isSized: state.isSized,
    setSizing,
    measure,
  }
}
