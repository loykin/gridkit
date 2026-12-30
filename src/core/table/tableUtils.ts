import type React from 'react'
import type { Column, Table } from '@/core/engine/tanstack/gridKitTable'

export type PhysicalPinRegion = 'left' | 'right'

export function toPhysicalPinRegion(
  pin: false | 'start' | 'end',
): PhysicalPinRegion | undefined {
  return pin === 'start' ? 'left' : pin === 'end' ? 'right' : undefined
}

export function colStyle(width: number): React.CSSProperties {
  return { width, boxSizing: 'border-box', flex: 'none' }
}

export function isPinnedEdge<T extends object>(
  col: Column<T>,
  table: Table<T>,
): 'left-edge' | 'right-edge' | false {
  const pinned = col.getIsPinned()
  const region = toPhysicalPinRegion(pinned)
  if (region === 'left') {
    const leftCols = table.getStartLeafColumns()
    return leftCols[leftCols.length - 1]?.id === col.id ? 'left-edge' : false
  }
  if (region === 'right') {
    const rightCols = table.getEndLeafColumns()
    return rightCols[0]?.id === col.id ? 'right-edge' : false
  }
  return false
}
