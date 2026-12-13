import { useMemo, useRef } from 'react'
import type { DataGridBaseProps, DataGridColumnDef, DataGridPaginationConfig } from '@/types'
import { createCheckboxColumn } from '@/features/selection/CheckboxColumn'
import { useDataGridCore } from '@/core/hooks/useDataGridCore'
import { useColumnSizing } from '@/core/hooks/useColumnSizing'
import { applyMetaWidthSizing } from '@/features/resizing/applyMetaWidthSizing'
import { useResolvedGridKitUI } from '@/core/UIAdapterContext'
import type { Table } from '@/core/engine/tanstack/gridKitTable'

interface UseDataGridBaseOptions<T extends object> extends DataGridBaseProps<T> {
  columns: DataGridColumnDef<T>[]
  /** Pagination config — presence enables pagination. Omit to disable. */
  pagination?: DataGridPaginationConfig
  // Row identity — required for DataGridDrag stable reordering
  getRowId?: (originalRow: T, index: number) => string
}

export function useDataGridBase<T extends object>(options: UseDataGridBaseOptions<T>) {
  const resolvedUI = useResolvedGridKitUI(options.uiAdapter)
  const {
    data = [],
    dataStore,
    queryMode,
    columns,
    enableSorting = true,
    enableMultiSort,
    maxMultiSortColCount,
    initialSorting,
    onSortingChange,
    manualSorting,
    manualFiltering,
    columnFilters,
    onColumnFiltersChange,
    globalFilter,
    onGlobalFilterChange,
    searchableColumns,
    enableColumnResizing = true,
    columnResizeMode,
    enableColumnFilters = false,
    visibilityState,
    initialPinning,
    columnSizing,
    columnSizingMode = 'flex',
    checkboxConfig,
    enableExpanding,
    getSubRows,
    enableGrouping,
    grouping,
    onGroupingChange,
    getRowId,
    tableKey,
    syncState,
    statePersistence,
    pagination,
    onTableReady,
    onColumnSizingChange,
    tableOptions,
    bordered,
    enableColumnReordering,
    onColumnOrderChange,
    onColumnVisibilityChange,
    enableColumnPinning,
    onColumnPinningChange,
  } = options

  const wrapperRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const selectionColumnWidth = checkboxConfig?.columnWidth
    ?? resolvedUI.appearance?.metrics?.selectionColumnWidth
  // Preserve the legacy default, including TanStack's global 60px minSize.
  // Only an explicit grid/adapter metric owns and locks this utility column.
  const hasSelectionColumnWidth = selectionColumnWidth !== undefined

  const columnsWithCheckbox = useMemo(() => {
    const base = checkboxConfig
      ? [
          createCheckboxColumn(
            checkboxConfig,
            selectionColumnWidth ?? 40,
            hasSelectionColumnWidth,
          ),
          ...columns,
        ]
      : columns
    return applyMetaWidthSizing(base)
  }, [columns, checkboxConfig, hasSelectionColumnWidth, selectionColumnWidth])

  const sizingTableRef = useRef<Table<T> | null>(null)
  const { sizing, userSizing, isSized, setSizing, measure } = useColumnSizing({
    tableRef: sizingTableRef,
    containerRef,
    mode: columnSizingMode,
    initialSizing: columnSizing,
  })

  const { table, queryState } = useDataGridCore({
    data,
    dataStore,
    queryMode,
    columns: columnsWithCheckbox,
    enableSorting,
    enableMultiSort,
    maxMultiSortColCount,
    initialSorting,
    onSortingChange,
    manualSorting,
    manualFiltering,
    columnFilters,
    onColumnFiltersChange,
    globalFilter,
    onGlobalFilterChange,
    searchableColumns,
    enableColumnResizing,
    columnResizeMode,
    enableColumnFilters,
    visibilityState,
    initialPinning,
    tableKey,
    syncState,
    statePersistence,
    pagination,
    onTableReady,
    onColumnSizingChange,
    tableOptions,
    enableExpanding,
    getSubRows,
    enableGrouping,
    grouping,
    onGroupingChange,
    getRowId,
    enableColumnReordering,
    onColumnOrderChange,
    onColumnVisibilityChange,
    enableColumnPinning,
    onColumnPinningChange,
    sizing,
    userSizing,
    setSizing,
  })

  sizingTableRef.current = table
  const rows = table.getRowModel().rows

  return { wrapperRef, containerRef, table, rows, isSized, bordered, measure, queryState }
}
