import type React from 'react'
import type { Header } from '@/core/engine/tanstack/gridKitTable'
import { renderedWidth } from '@/core/engine/tanstack/flexWidth'
import { GRID_Z } from '@/core/stacking'

interface ColumnResizeHandleProps<T extends object> {
  header: Header<T, unknown>
  enabled?: boolean
}

/**
 * Resizes the header's column until the pointer is released. TanStack's getResizeHandler()
 * takes its direction from the table, but an end-pinned column grows to the left while the
 * others grow to the right, so the drag is handled here for every column and input type.
 */
function startResize<T extends object>(header: Header<T, unknown>, event: React.PointerEvent) {
  if (event.button !== 0 || !event.isPrimary) return
  event.stopPropagation()

  const { column } = header
  const { table } = header.getContext()
  const { pointerId, clientX: startOffset } = event
  const target = event.currentTarget.ownerDocument
  const direction = column.getIsPinned() === 'end' ? -1 : 1
  const startSize = column.getSize()
  let width = startSize

  const commit = () => table.setColumnSizing((current) => ({ ...current, [column.id]: width }))

  const onMove = (move: PointerEvent) => {
    if (move.pointerId !== pointerId) return
    const deltaOffset = Math.round(move.clientX - startOffset) * direction
    width = renderedWidth(column.columnDef, startSize + deltaOffset)
    table.setColumnResizing((current) => ({ ...current, deltaOffset }))
    if (table.options.columnResizeMode !== 'onEnd') commit()
  }

  const onEnd = (end: PointerEvent) => {
    if (end.pointerId !== pointerId) return
    target.removeEventListener('pointermove', onMove)
    target.removeEventListener('pointerup', onEnd)
    target.removeEventListener('pointercancel', onEnd)
    if (width !== startSize) commit()
    table.resetHeaderSizeInfo(true)
  }

  target.addEventListener('pointermove', onMove)
  target.addEventListener('pointerup', onEnd)
  target.addEventListener('pointercancel', onEnd)
  table.setColumnResizing((current) => ({
    ...current,
    isResizingColumn: column.id,
    startOffset,
    startSize,
    deltaOffset: 0,
  }))
}

export function ColumnResizeHandle<T extends object>({
  header,
  enabled,
}: ColumnResizeHandleProps<T>) {
  const isLeafHeader = header.subHeaders.length === 0 && !header.isPlaceholder
  const canResize = isLeafHeader && enabled && header.column.getCanResize()
  if (!canResize) return null

  return (
    <div
      onPointerDown={(event) => startResize(header, event)}
      onClick={(event) => event.stopPropagation()}
      data-side={header.column.getIsPinned() === 'end' ? 'left' : 'right'}
      className="gridkit-resize-handle"
      style={{ zIndex: GRID_Z.resizeHandle }}
    >
      <div
        data-resizing={header.column.getIsResizing() ? 'true' : undefined}
        className="gridkit-resize-bar"
      />
    </div>
  )
}
