import type React from 'react'
import type { Column } from '@/core/engine/tanstack/gridKitTable'
import type { TableLayoutModel } from './layout/tableLayoutTypes'
import { columnSegmentProps, type ColumnSegment } from './columnSegments'

const SEGMENTS: ColumnSegment[] = ['start', 'center', 'end']

export interface RowSegmentCellInfo {
  segment: ColumnSegment
  /** Last column of its segment. */
  isLast: boolean
  /** Last centre column in fill-last mode: grows to the centre segment's width. */
  isFillCell: boolean
}

/**
 * Renders a row's cells as [start][center][end] segment wrappers. Pinned segments are sticky inside
 * the shared horizontal scroller, so one row element carries every cell and a single height.
 */
export function RowSegments<T extends object>({
  layout,
  renderCell,
  showSpacer = false,
}: {
  layout: TableLayoutModel<T>
  renderCell: (column: Column<T>, info: RowSegmentCellInfo) => React.ReactNode
  /** Spacer that fills the centre segment in spacer mode. */
  showSpacer?: boolean
}) {
  const fillLast = layout.tableWidthMode === 'fill-last'
  return (
    <>
      {SEGMENTS.map((segment) => {
        const columns = layout.segments[segment]
        if (segment !== 'center' && columns.length === 0) return null
        return (
          <div key={segment} {...columnSegmentProps(segment, layout.segmentWidths[segment], layout.pinnedSticky)}>
            {columns.map((column, index) => {
              const isLast = index === columns.length - 1
              return renderCell(column, {
                segment,
                isLast,
                isFillCell: fillLast && segment === 'center' && isLast,
              })
            })}
            {segment === 'center' && showSpacer && (
              <div role="gridcell" style={{ flex: 1, minWidth: 0, padding: 0 }} />
            )}
          </div>
        )
      })}
    </>
  )
}
