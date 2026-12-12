import type { ReactNode } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { RowDragContext } from '@/features/reordering/RowDragContext'
import { GRID_Z } from '@/core/stacking'

interface SortableRowProps {
  row: { id: string }
  children: ReactNode
}

/**
 * Wraps a DataGridBodyRow with dnd-kit sortable behaviour.
 * Provides RowDragContext so DragHandleCell can attach listeners without props.
 */
export function SortableRow({ row, children }: SortableRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
  })

  return (
    <RowDragContext.Provider value={{ listeners, attributes, isDragging }}>
      <div
        ref={setNodeRef}
        style={{
          transform: CSS.Transform.toString(transform),
          transition,
          opacity: isDragging ? 0.4 : 1,
          position: 'relative',
          zIndex: isDragging ? GRID_Z.rowDragging : GRID_Z.rowIdle,
        }}
      >
        {children}
      </div>
    </RowDragContext.Provider>
  )
}
