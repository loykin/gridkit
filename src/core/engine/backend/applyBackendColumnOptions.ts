import type { DataGridColumnDef } from '@/types'

/**
 * Applies the backend-mode column options that map onto TanStack column options:
 * `meta.backend.sortable: false` turns sorting off for that column (an explicit
 * `enableSorting` on the column wins). Runs only when the grid queries a backend.
 */
export function applyBackendColumnOptions<T extends object>(
  columns: readonly DataGridColumnDef<T>[],
): DataGridColumnDef<T>[] {
  return columns.map((col) => {
    const next = 'columns' in col && col.columns
      ? { ...col, columns: applyBackendColumnOptions(col.columns) }
      : { ...col }
    if (next.enableSorting == null && col.meta?.backend?.sortable === false) next.enableSorting = false
    return next
  })
}
