import type React from 'react'
import type { Column, Table } from '@/core/engine/tanstack/gridKitTable'
import { GRID_Z } from '@/core/stacking'
import { toPhysicalPinRegion } from './tableUtils'

/**
 * A row of the table is laid out as [start][center][end]. Start/end segments are sticky inside the
 * horizontal scroller, so pinned columns stay put while the centre scrolls beneath them
 * (docs/architecture.md, docs/playbooks/styling.md).
 */
export type ColumnSegment = 'start' | 'center' | 'end'

export interface ColumnSegments<T extends object> {
  start: Column<T>[]
  center: Column<T>[]
  end: Column<T>[]
}

export function columnSegmentOf<T extends object>(column: Column<T, unknown>): ColumnSegment {
  const region = toPhysicalPinRegion(column.getIsPinned() || false)
  return region === 'left' ? 'start' : region === 'right' ? 'end' : 'center'
}

export function splitColumnSegments<T extends object>(columns: Column<T>[]): ColumnSegments<T> {
  const segments: ColumnSegments<T> = { start: [], center: [], end: [] }
  for (const column of columns) segments[columnSegmentOf(column)].push(column)
  return segments
}

/**
 * Visible leaf columns in the order they appear on screen: start, center, end. Pinning moves a column
 * without changing `getVisibleLeafColumns()`, so anything that follows the screen must use this.
 */
export function columnsInRenderOrder<T extends object>(table: Table<T>): Column<T>[] {
  const { start, center, end } = splitColumnSegments(table.getVisibleLeafColumns())
  return [...start, ...center, ...end]
}

/**
 * Geometry of one segment wrapper. Paint (background, edge shadow) belongs to CSS via
 * [data-segment] / [data-sticky]. When `sticky` is false the pinned segments scroll with the row.
 */
export function columnSegmentStyle(
  segment: ColumnSegment,
  width: number,
  sticky = true,
): React.CSSProperties {
  if (segment === 'center') {
    return {
      position: 'relative',
      zIndex: GRID_Z.centerSegment,
      display: 'flex',
      flex: '1 0 auto',
      width,
    }
  }
  return {
    position: sticky ? 'sticky' : 'relative',
    ...(sticky && (segment === 'start' ? { left: 0 } : { right: 0 })),
    zIndex: GRID_Z.pinnedSegment,
    display: 'flex',
    flex: 'none',
    width,
  }
}

/**
 * A full-width row's content (empty state, group label, detail panel) stays in view while the row
 * itself spans every column: it sticks to the scroller's left edge with the viewport's width.
 */
export function fullWidthCellStyle(viewportWidth: number | undefined): React.CSSProperties {
  return {
    position: 'sticky',
    left: 0,
    flex: 'none',
    width: viewportWidth ?? '100%',
    boxSizing: 'border-box',
  }
}

/** Props for one segment wrapper element. */
export function columnSegmentProps(
  segment: ColumnSegment,
  width: number,
  sticky = true,
) {
  return {
    role: 'presentation' as const,
    'data-segment': segment,
    'data-sticky': segment !== 'center' && sticky ? 'true' : undefined,
    style: columnSegmentStyle(segment, width, sticky),
  }
}
