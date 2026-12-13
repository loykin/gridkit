/** Default `minSize` of every column; TanStack clamps rendered widths to it. */
export const DEFAULT_MIN_COLUMN_SIZE = 60

/** The parts of a column definition that decide its rendered width. */
export interface FlexWidthColumn {
  minSize?: number
  maxSize?: number
  meta?: { flex?: number; minWidth?: number }
}

/**
 * The width TanStack renders for a column: `width` clamped to minSize/maxSize.
 * Width arithmetic must use this value, or a column whose size is below the default
 * minSize (e.g. the 40px selection column) renders wider than the space reserved for it.
 */
export function renderedWidth(col: FlexWidthColumn, width: number): number {
  const min = col.minSize ?? DEFAULT_MIN_COLUMN_SIZE
  const max = col.maxSize ?? Number.MAX_SAFE_INTEGER
  return Math.min(Math.max(width, min), max)
}

/** Width of a flex column after its `meta.minWidth` floor and its minSize/maxSize. */
function boundFlexWidth(col: FlexWidthColumn, width: number): number {
  return renderedWidth(col, Math.max(col.meta?.minWidth ?? DEFAULT_MIN_COLUMN_SIZE, width))
}

/**
 * Shares `available` among flex columns by their `meta.flex` ratio. A column whose share
 * falls outside its bounds is fixed at the bound and the rest is shared again among the
 * other columns, as CSS flexbox does, so a column raised to its minimum does not push the
 * row past the container. The last column takes the rounding remainder. When the minimums
 * alone exceed `available`, the columns get their minimums and the row overflows.
 */
export function distributeFlexWidth<C extends FlexWidthColumn>(
  cols: readonly C[],
  available: number,
): Map<C, number> {
  const widths = new Map<C, number>()
  let pending = [...cols]
  let remaining = available

  const flexOf = (col: C) => col.meta?.flex ?? 0
  const shareOf = (col: C, flexSum: number) => (flexSum > 0 ? (flexOf(col) / flexSum) * remaining : 0)

  for (;;) {
    const flexSum = pending.reduce((sum, col) => sum + flexOf(col), 0)
    const outOfBounds = pending.filter((col) => {
      const share = shareOf(col, flexSum)
      return boundFlexWidth(col, share) !== share
    })
    if (outOfBounds.length === 0 || outOfBounds.length === pending.length) break
    for (const col of outOfBounds) {
      const width = boundFlexWidth(col, shareOf(col, flexSum))
      widths.set(col, width)
      remaining -= width
    }
    pending = pending.filter((col) => !outOfBounds.includes(col))
  }

  const flexSum = pending.reduce((sum, col) => sum + flexOf(col), 0)
  let distributed = 0
  pending.forEach((col, i) => {
    const isLast = i === pending.length - 1
    const raw = isLast ? remaining - distributed : Math.floor(shareOf(col, flexSum))
    const width = boundFlexWidth(col, raw)
    widths.set(col, width)
    distributed += width
  })
  return widths
}
