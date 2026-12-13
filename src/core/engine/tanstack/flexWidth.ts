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
 * Shares `available` among flex columns by their `meta.flex` ratio, resolving bounds the
 * way CSS flexbox resolves flexible lengths: each round, compare every share with its
 * bounded width. If the shares raised to a minimum outweigh those cut to a maximum, fix
 * the raised ones; if the cut ones outweigh, fix those; then share what is left among the
 * rest. A column raised to its minimum therefore does not push the row past the container,
 * and space a capped column cannot take goes to the others. The last column takes the
 * rounding remainder. When the minimums alone exceed `available`, the columns get their
 * minimums and the row overflows.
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

  while (pending.length > 0) {
    const flexSum = pending.reduce((sum, col) => sum + flexOf(col), 0)
    const violations = new Map(
      pending.map((col) => {
        const share = shareOf(col, flexSum)
        return [col, boundFlexWidth(col, share) - share] as const
      }),
    )
    const totalViolation = [...violations.values()].reduce((sum, v) => sum + v, 0)
    const frozen = pending.filter((col) => {
      const v = violations.get(col)!
      return totalViolation > 0 ? v > 0 : totalViolation < 0 ? v < 0 : v !== 0
    })
    if (frozen.length === 0) break
    for (const col of frozen) {
      const width = boundFlexWidth(col, shareOf(col, flexSum))
      widths.set(col, width)
      remaining -= width
    }
    pending = pending.filter((col) => !frozen.includes(col))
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
