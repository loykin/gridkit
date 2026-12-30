import { useCallback } from 'react'
import type { Row, Table } from '@/core/engine/tanstack/gridKitTable'
import { columnsInRenderOrder } from '@/core/table/columnSegments'

function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

/** Data rows in display order. Group rows stand for their members, whether or not they are expanded. */
function dataRowsOf<T extends object>(rows: Row<T>[]): Row<T>[] {
  return rows.flatMap((row) => (row.getIsGrouped() ? dataRowsOf(row.subRows) : [row]))
}

/**
 * Returns a function that exports the current table data to a CSV file.
 * Follows the screen: visible columns in their order (pinned ones at the ends), filters and sorting.
 * Every page is exported.
 *
 * Usage:
 *   function ExportButton({ table }: { table: Table<Employee> }) {
 *     const exportCSV = useCSVExport(table)
 *     return <button onClick={exportCSV}>Export CSV</button>
 *   }
 */
export function useCSVExport<T extends object>(
  table: Table<T>,
  filename = 'export.csv',
): () => void {
  return useCallback(() => {
    const cols = columnsInRenderOrder(table)
      .filter((col) => col.columnDef.meta?.filterType !== false && col.id !== 'select' && col.id !== 'drag' && col.id !== 'expand')

    const headerRow = cols
      .map((col) => escapeCSV(String(col.columnDef.header ?? col.id)))
      .join(',')

    const dataRows = dataRowsOf(table.getSortedRowModel().rows).map((row) =>
      cols.map((col) => escapeCSV(String(row.getValue(col.id) ?? ''))).join(','),
    )

    const csv = [headerRow, ...dataRows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }, [table, filename])
}
