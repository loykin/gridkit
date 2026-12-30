import type { Column } from '@/core/engine/tanstack/gridKitTable'
import type { TableWidthMode } from '@/types'
import { splitColumnSegments } from '@/core/table/columnSegments'
import type { TableLayoutModel } from './tableLayoutTypes'

/** Centre width that must stay visible beside sticky pinned columns (capped at the centre's own width). */
export const MIN_CENTER_VIEWPORT = 64

export interface BuildTableLayoutModelInput<T extends object> {
  visibleLeafColumns: Column<T>[]
  tableWidthMode: TableWidthMode
  enableColumnReordering: boolean
  hasVScroll: boolean
  /** Content width of the body scroller; undefined before the first measurement. */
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
  const columnBoxes = new Map<string, { left: number; width: number }>()
  const segmentWidths = { start: 0, center: 0, end: 0 }
  for (const segment of ['start', 'center', 'end'] as const) {
    for (const column of segments[segment]) {
      const width = column.getSize()
      columnBoxes.set(column.id, { left: segmentWidths[segment], width })
      segmentWidths[segment] += width
    }
  }

  const baseWidth = segmentWidths.start + segmentWidths.center + segmentWidths.end
  const lastCenter = segments.center[segments.center.length - 1]
  // Fill is presentation only. Never feed viewport-dependent widths back into TanStack sizing.
  if (tableWidthMode === 'fill-last' && lastCenter && viewportWidth && viewportWidth > baseWidth) {
    const extra = viewportWidth - baseWidth
    columnBoxes.get(lastCenter.id)!.width += extra
    segmentWidths.center += extra
  }
  const pinnedSticky = pinnedStickyOverride ?? pinnedColumnsFit(segmentWidths, viewportWidth)
  const right = pinnedSticky ? segmentWidths.end : 0
  const marginRight = hasVScroll ? `calc(${right}px + var(--gridkit-scrollbar-size, 8px))` : right

  return {
    columns: [...segments.start, ...segments.center, ...segments.end],
    segments,
    columnBoxes,
    segmentWidths,
    totalWidth: segmentWidths.start + segmentWidths.center + segmentWidths.end,
    tableWidthMode,
    reorderEnabled: enableColumnReordering,
    pinnedSticky,
    viewportWidth,
    // The horizontal scrollbar sits under the centre while pinned segments stick.
    horizontalScrollbarStyle: pinnedSticky
      ? { marginLeft: segmentWidths.start, marginRight }
      : { marginLeft: 0, marginRight },
    scrollPadding: pinnedSticky
      ? { left: segmentWidths.start, right: segmentWidths.end }
      : { left: 0, right: 0 },
  }
}
