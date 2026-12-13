import type { DataGridColumnDef } from '@/types'

/**
 * Translates the `meta` width options into TanStack's sizing fields, so the table
 * renders, resizes and distributes flex space from one set of values:
 * `meta.width` → `size` (an explicit `size` wins), `meta.minWidth` → `minSize` and
 * `meta.maxWidth` → `maxSize` (with both set, the tighter bound wins).
 */
export function applyMetaSizing<T extends object>(
  columns: readonly DataGridColumnDef<T>[],
): DataGridColumnDef<T>[] {
  return columns.map((col) => {
    const next = 'columns' in col && col.columns ? { ...col, columns: applyMetaSizing(col.columns) } : { ...col }
    const meta = col.meta
    if (next.size == null && meta?.width != null) next.size = meta.width
    if (meta?.minWidth != null) next.minSize = Math.max(next.minSize ?? 0, meta.minWidth)
    if (meta?.maxWidth != null) next.maxSize = Math.min(next.maxSize ?? Number.MAX_SAFE_INTEGER, meta.maxWidth)
    return next
  })
}
