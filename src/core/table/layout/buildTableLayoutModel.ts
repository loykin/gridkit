import type { Column } from '@/core/engine/tanstack/gridKitTable'
import type { TableWidthMode } from '@/types'
import { segmentWidth, splitColumnSegments } from '@/core/table/columnSegments'
import type { TableLayoutModel } from './tableLayoutTypes'

/** Centre width that must stay visible beside sticky pinned columns (capped at the centre's own width). */
export const MIN_CENTER_VIEWPORT = 64

const V_SCROLLBAR_GUTTER = 8

export interface BuildTableLayoutModelInput<T extends object> {
  visibleLeafColumns: Column<T>[]
  tableWidthMode: TableWidthMode
  enableColumnReordering: boolean
  hasVScroll: boolean
  /** clientWidth of the body scroller; undefined before the first measurement. */
  viewportWidth?: number
  /** Overrides the fit decision (held while a column resize is in progress). */
  pinnedSticky?: boolean
}

export function pinnedColumnsFit(
  widths: { start: number; center: number; end: number },
  viewportWidth: number | undefined,
) {
  const pinned = widths.start + widths.end
  if (pinned === 0 || viewportWidth == null || viewportWidth <= 0) return true
  return pinned + Math.min(widths.center, MIN_CENTER_VIEWPORT) <= viewportWidth
}

export function buildTableLayoutModel<T extends object>({
  visibleLeafColumns,
  tableWidthMode,
  enableColumnReordering,
  hasVScroll,
  viewportWidth,
  pinnedSticky: pinnedStickyOverride,
}: BuildTableLayoutModelInput<T>): TableLayoutModel<T> {
  const segments = splitColumnSegments(visibleLeafColumns)
  const segmentWidths = {
    start: segmentWidth(segments.start),
    center: segmentWidth(segments.center),
    end: segmentWidth(segments.end),
  }
  const pinnedSticky = pinnedStickyOverride ?? pinnedColumnsFit(segmentWidths, viewportWidth)
  const gutter = hasVScroll ? V_SCROLLBAR_GUTTER : 0

  return {
    columns: [...segments.start, ...segments.center, ...segments.end],
    segments,
    segmentWidths,
    totalWidth: segmentWidths.start + segmentWidths.center + segmentWidths.end,
    tableWidthMode,
    reorderEnabled: enableColumnReordering,
    pinnedSticky,
    viewportWidth,
    // The horizontal scrollbar sits under the centre while pinned segments stick.
    horizontalScrollbarStyle: pinnedSticky
      ? { marginLeft: segmentWidths.start, marginRight: segmentWidths.end + gutter }
      : { marginLeft: 0, marginRight: gutter },
    scrollPadding: pinnedSticky
      ? { left: segmentWidths.start, right: segmentWidths.end }
      : { left: 0, right: 0 },
  }
}
