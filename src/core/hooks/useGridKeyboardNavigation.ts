import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type React from 'react'
import type { Row, Table } from '@/core/engine/tanstack/gridKitTable'
import type { Virtualizer } from '@tanstack/react-virtual'
import { columnsInRenderOrder } from '@/core/table/columnSegments'

export interface GridFocusCell {
  rowIndex: number
  /** Position on screen, which differs from the definition order once a column is pinned. */
  colIndex: number
}

interface UseGridKeyboardNavigationOptions<T extends object> {
  enabled?: boolean
  rows: Row<T>[]
  table: Table<T>
  containerRef: React.RefObject<HTMLDivElement | null>
  rowVirtualizer?: Virtualizer<HTMLDivElement, Element>
  editingCellId: string | null
  startEdit: (cellId: string) => void
  stopEdit: () => void
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName)
}

export function useGridKeyboardNavigation<T extends object>({
  enabled = true,
  rows,
  table,
  containerRef,
  rowVirtualizer,
  editingCellId,
  startEdit,
  stopEdit,
}: UseGridKeyboardNavigationOptions<T>) {
  const columnIndexById = new Map(columnsInRenderOrder(table).map((column, index) => [column.id, index]))
  const maxRowIndex = Math.max(rows.length - 1, 0)
  const maxColIndex = Math.max(columnIndexById.size - 1, 0)
  const [focusedCell, setFocusedCell] = useState<GridFocusCell>({ rowIndex: 0, colIndex: 0 })
  const [focusActive, setFocusActive] = useState(false)
  const pendingFocusRef = useRef<GridFocusCell | null>(null)
  // Whether a key is ending the edit, so focus belongs back on the cell.
  const endedByKeyRef = useRef(false)

  const clampCell = useCallback((cell: GridFocusCell): GridFocusCell => ({
    rowIndex: Math.min(Math.max(cell.rowIndex, 0), maxRowIndex),
    colIndex: Math.min(Math.max(cell.colIndex, 0), maxColIndex),
  }), [maxColIndex, maxRowIndex])

  const focusCellElement = useCallback((cell: GridFocusCell) => {
    const container = containerRef.current
    if (!container) return false
    const selector = `[data-gridkit-cell="true"][data-row-index="${cell.rowIndex}"][data-col-index="${cell.colIndex}"]`
    const el = container.querySelector<HTMLElement>(selector)
    if (!el) return false
    el.focus({ preventScroll: true })
    scrollCellIntoViewInline(el)
    return true
  }, [containerRef])

  const moveFocus = useCallback((nextCell: GridFocusCell) => {
    const next = clampCell(nextCell)
    setFocusedCell(next)
    setFocusActive(true)
    pendingFocusRef.current = next
    rowVirtualizer?.scrollToIndex(next.rowIndex, { align: 'auto' })

    requestAnimationFrame(() => {
      if (pendingFocusRef.current === next && focusCellElement(next)) {
        pendingFocusRef.current = null
      }
    })
  }, [clampCell, focusCellElement, rowVirtualizer])

  const handleCellFocus = useCallback((cell: GridFocusCell) => {
    setFocusedCell(clampCell(cell))
    setFocusActive(true)
  }, [clampCell])

  useEffect(() => {
    const pending = pendingFocusRef.current
    if (pending && focusCellElement(pending)) {
      pendingFocusRef.current = null
    }
  })

  useEffect(() => {
    setFocusedCell((current) => clampCell(current))
  }, [clampCell])

  // An editor may refuse Enter and stay open; a press after that decides where focus goes.
  useEffect(() => {
    if (!editingCellId) return
    const handlePointerDown = () => { endedByKeyRef.current = false }
    document.addEventListener('pointerdown', handlePointerDown, true)
    return () => document.removeEventListener('pointerdown', handlePointerDown, true)
  }, [editingCellId])

  // Closing the editor removes the focused input, and the browser drops focus on the body.
  const wasEditingRef = useRef(false)
  useLayoutEffect(() => {
    const ended = wasEditingRef.current && !editingCellId
    wasEditingRef.current = !!editingCellId
    if (!ended || !endedByKeyRef.current) return
    endedByKeyRef.current = false
    if (enabled && document.activeElement === document.body) focusCellElement(focusedCell)
  }, [editingCellId, enabled, focusCellElement, focusedCell])

  const handleCellKeyDown = useCallback((event: React.KeyboardEvent<HTMLElement>, cell: GridFocusCell) => {
    if (!enabled) return

    if (editingCellId) {
      endedByKeyRef.current = event.key === 'Enter' || event.key === 'Escape'
      if (event.key === 'Escape') {
        event.preventDefault()
        stopEdit()
      }
      return
    }

    if (isEditableTarget(event.target)) return

    let next: GridFocusCell | null = null
    if (event.key === 'ArrowRight') next = { ...cell, colIndex: cell.colIndex + 1 }
    else if (event.key === 'ArrowLeft') next = { ...cell, colIndex: cell.colIndex - 1 }
    else if (event.key === 'ArrowDown') next = { ...cell, rowIndex: cell.rowIndex + 1 }
    else if (event.key === 'ArrowUp') next = { ...cell, rowIndex: cell.rowIndex - 1 }
    else if (event.key === 'Home') next = { ...cell, colIndex: 0 }
    else if (event.key === 'End') next = { ...cell, colIndex: maxColIndex }
    else if (event.key === 'PageDown') next = { ...cell, rowIndex: cell.rowIndex + 10 }
    else if (event.key === 'PageUp') next = { ...cell, rowIndex: cell.rowIndex - 10 }

    if (next) {
      event.preventDefault()
      moveFocus(next)
      return
    }

    if (event.key === 'Enter') {
      const row = rows[cell.rowIndex]
      const columnId = event.currentTarget.dataset.colId
      const targetCell = row?.getAllCells().find((item) => item.column.id === columnId)
      if (targetCell?.column.columnDef.meta?.editCell) {
        event.preventDefault()
        startEdit(targetCell.id)
      }
      return
    }

    if (event.key === ' ') {
      const container = containerRef.current
      const selector = `[data-gridkit-cell="true"][data-row-index="${cell.rowIndex}"][data-col-id="__select__"] input[type="checkbox"]`
      const checkbox = container?.querySelector<HTMLInputElement>(selector)
      if (checkbox) {
        event.preventDefault()
        checkbox.click()
      }
    }
  }, [containerRef, editingCellId, enabled, maxColIndex, moveFocus, rows, startEdit, stopEdit])

  return {
    focusedCell: enabled ? focusedCell : undefined,
    activeFocusedCell: enabled && focusActive ? focusedCell : undefined,
    columnIndexById: enabled ? columnIndexById : undefined,
    handleCellKeyDown: enabled ? handleCellKeyDown : undefined,
    handleCellFocus: enabled ? handleCellFocus : undefined,
  }
}

/**
 * Horizontal counterpart of the virtualizer's vertical scrollToIndex. Focus uses preventScroll so the
 * page itself never jumps; the body scroller is scrolled here instead. Its scroll-padding equals the
 * sticky pinned widths, so a centre cell is never left underneath a pinned column.
 */
function scrollCellIntoViewInline(cell: HTMLElement) {
  if (cell.closest('[data-segment][data-sticky]')) return
  const scroller = cell.closest<HTMLElement>('.gridkit-body-scroll')
  if (!scroller) return
  const style = getComputedStyle(scroller)
  const padLeft = parseFloat(style.scrollPaddingLeft) || 0
  const padRight = parseFloat(style.scrollPaddingRight) || 0
  const view = scroller.getBoundingClientRect()
  const box = cell.getBoundingClientRect()
  const visibleLeft = view.left + scroller.clientLeft + padLeft
  const visibleRight = view.left + scroller.clientLeft + scroller.clientWidth - padRight
  let delta = 0
  if (box.left < visibleLeft || box.width > visibleRight - visibleLeft) delta = box.left - visibleLeft
  else if (box.right > visibleRight) delta = box.right - visibleRight
  if (delta !== 0) scroller.scrollLeft += delta
}
