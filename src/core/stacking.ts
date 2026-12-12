/**
 * Single source of truth for z-index used by grid layout.
 *
 * TS owns geometry and stacking; CSS owns paint (docs/design/sticky-pinning.md §4.6).
 * New layers go here, never into src/styles/index.css — cssLayoutGuard.test.ts enforces it.
 *
 * The one layer still declared in CSS is .gridkit-cell:focus-visible (z-index 1): :focus-visible has no
 * inline-style equivalent, and the layer is local to the cell's row segment.
 */
export const GRID_Z = {
  /** Centre column segment of a header/filter/body row; a stacking context below the pinned segments. */
  centerSegment: 1,
  /** Sticky start/end column segment of a header/filter/body row. */
  pinnedSegment: 2,
  /** Header cell inside its segment (absolutely positioned by the header layout plan). */
  headerCell: 1,
  /** Header cell being dragged for column reordering. */
  headerCellDragging: 2,
  /** Column resize handle, above the header cell's content. */
  resizeHandle: 1,
  /** Custom scrollbar tracks, above the sticky pinned segments they overlay. */
  scrollbar: 3,
  /** Row being dragged in DataGridDrag; idle rows stay at 0 so the dragged one wins. */
  rowDragging: 1,
  rowIdle: 0,
  /** Portalled popovers and menus, outside the grid's stacking context. */
  portal: 50,
} as const
