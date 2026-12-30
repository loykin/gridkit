import type React from 'react'
import type { Column } from '@/core/engine/tanstack/gridKitTable'
import type { TableWidthMode } from '@/types'
import type { ColumnSegment, ColumnSegments } from '@/core/table/columnSegments'

/**
 * One horizontal scroller holds header and body rows laid out as [start][center][end]
 * (docs/decisions/0002-single-dom-rows-with-sticky-pinning.md).
 */
export interface TableLayoutModel<T extends object> {
  /** Visible leaf columns in render order: start, center, end. */
  columns: Column<T>[]
  segments: ColumnSegments<T>
  /** Final border-box widths and segment-relative offsets, keyed by leaf id. */
  columnBoxes: ReadonlyMap<string, { left: number; width: number }>
  segmentWidths: Record<ColumnSegment, number>
  totalWidth: number
  tableWidthMode: TableWidthMode
  /** Only centre columns reorder; pinned columns keep their place. */
  reorderEnabled: boolean
  /**
   * Whether start/end segments stick. False when the pinned columns do not fit the viewport: they
   * then scroll like any other column, so every column stays reachable. Pinning state is unchanged.
   */
  pinnedSticky: boolean
  horizontalScrollbarStyle: React.CSSProperties
  /** Content width of the body scroller; full-width rows (empty, group, detail) stick to it. */
  viewportWidth?: number
  /** Keeps keyboard-focused / scrolled-into-view centre cells clear of the sticky segments. */
  scrollPadding: { left: number; right: number }
}
