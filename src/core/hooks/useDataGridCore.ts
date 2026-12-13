import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  useTable,
  type ColumnFiltersState,
  type ColumnOrderState,
  type ColumnPinningState,
  type ColumnSizingState,
  type ExpandedState,
  type FilterFn,
  type GridKitTableFeatures,
  type GroupingState,
  type PaginationState,
  type SortingState,
  type VisibilityState,
} from '@/core/engine/tanstack/gridKitTable'
import type {
  DataGridBaseProps,
  DataGridPaginationConfig,
} from '@/types'
import { useTableStore } from '@/core/hooks/useTableStore'
import { useGridStatePersistence } from '@/core/hooks/useGridStatePersistence'
import { useDataStoreSubscription } from '@/core/engine/hooks/useDataStoreSubscription'
import { useDataStoreQueryState } from '@/core/engine/hooks/useDataStoreQueryState'
import { gridKitFeatures } from '@/core/engine/tanstack/gridKitFeatures'
import { useBackendQuerySync } from '@/core/engine/hooks/useBackendQuerySync'
import { useBackendCapabilitiesWarning } from '@/core/engine/hooks/useBackendCapabilitiesWarning'
import { defaultGlobalFilterFn } from '@/features/filters/logic/filterFns'
import { enrichFilterColumns } from '@/features/filters/logic/enrichFilterColumns'
import { applyBackendColumnOptions } from '@/core/engine/backend/applyBackendColumnOptions'
import { useSearchableFilterFn } from '@/features/filters/hooks/useSearchableFilterFn'
import { deriveInitialColumnPinning } from '@/features/pinning/deriveInitialColumnPinning'

interface UseDataGridCoreOptions<T extends object> extends Pick<
  DataGridBaseProps<T>,
  | 'data'
  | 'dataStore'
  | 'queryMode'
  | 'enableSorting'
  | 'enableMultiSort'
  | 'maxMultiSortColCount'
  | 'initialSorting'
  | 'onSortingChange'
  | 'manualSorting'
  | 'manualFiltering'
  | 'columnFilters'
  | 'onColumnFiltersChange'
  | 'globalFilter'
  | 'onGlobalFilterChange'
  | 'searchableColumns'
  | 'enableColumnResizing'
  | 'columnResizeMode'
  | 'enableColumnFilters'
  | 'visibilityState'
  | 'initialPinning'
  | 'tableKey'
  | 'syncState'
  | 'statePersistence'
  | 'onTableReady'
  | 'onColumnSizingChange'
  | 'enableExpanding'
  | 'getSubRows'
  | 'enableGrouping'
  | 'grouping'
  | 'onGroupingChange'
  | 'tableOptions'
  | 'enableColumnReordering'
  | 'onColumnOrderChange'
  | 'onColumnVisibilityChange'
  | 'enableColumnPinning'
  | 'onColumnPinningChange'
> {
  columns: DataGridBaseProps<T>['columns']
  getRowId?: (originalRow: T, index: number) => string
  pagination?: DataGridPaginationConfig
  sizing: ColumnSizingState
  /** The user-set subset of `sizing`; this is what state persistence saves. */
  userSizing: ColumnSizingState
  setSizing: React.Dispatch<React.SetStateAction<ColumnSizingState>>
}

export function useDataGridCore<T extends object>({
  data = [],
  dataStore,
  queryMode = 'client',
  columns,
  enableSorting = true,
  enableMultiSort = false,
  maxMultiSortColCount = 3,
  initialSorting,
  onSortingChange,
  manualSorting = false,
  manualFiltering = false,
  columnFilters: externalColumnFilters,
  onColumnFiltersChange,
  globalFilter: externalGlobalFilter,
  onGlobalFilterChange,
  searchableColumns,
  enableColumnResizing = true,
  columnResizeMode = 'onChange',
  enableColumnFilters = false,
  visibilityState,
  initialPinning,
  tableKey,
  syncState = false,
  statePersistence,
  pagination,
  onTableReady,
  onColumnSizingChange,
  enableExpanding = false,
  getSubRows,
  enableGrouping = false,
  grouping: externalGrouping,
  onGroupingChange,
  getRowId,
  tableOptions,
  enableColumnReordering = false,
  onColumnOrderChange,
  onColumnVisibilityChange,
  onColumnPinningChange,
  sizing,
  userSizing,
  setSizing,
}: UseDataGridCoreOptions<T>) {
  const enablePagination = !!pagination
  const enableBackendQuery = queryMode === 'backend' && !!dataStore
  const isPageIndexControlled = pagination?.pageIndex !== undefined

  const { register, update, tables } = useTableStore()
  const persisted = tableKey ? tables[tableKey] : undefined

  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>([])
  const [expanded, setExpanded] = useState<ExpandedState>({})
  const [internalGrouping, setInternalGrouping] = useState<GroupingState>([])
  const [sorting, setSorting] = useState<SortingState>(initialSorting ?? [])
  const [columnPinning, setColumnPinning] = useState<ColumnPinningState>(() =>
    deriveInitialColumnPinning(columns, initialPinning),
  )
  const [internalFilters, setInternalFilters] = useState<ColumnFiltersState>([])
  const [internalGlobal, setInternalGlobal] = useState(persisted?.searchTerm ?? '')
  const [internalColumnVisibility, setInternalColumnVisibility] = useState<VisibilityState>({})
  const [paginationState, setPaginationState] = useState<PaginationState>({
    pageIndex: pagination?.pageIndex ?? persisted?.pagination.pageIndex ?? pagination?.initialPageIndex ?? 0,
    pageSize: persisted?.pagination.pageSize ?? pagination?.pageSize ?? 20,
  })

  const tableReadyCalled = useRef(false)

  // Register for state persistence
  useEffect(() => {
    if (tableKey && syncState) {
      register(tableKey, {
        pagination: {
          pageIndex: pagination?.initialPageIndex ?? 0,
          pageSize: pagination?.pageSize ?? 20,
        },
      })
    }
  }, [tableKey, syncState, register, pagination])

  const effectiveGrouping = externalGrouping ?? internalGrouping
  const effectiveGlobalFilter = externalGlobalFilter ?? internalGlobal
  const effectiveColumnFilters = externalColumnFilters ?? internalFilters
  const effectiveColumnVisibility = visibilityState ?? internalColumnVisibility
  const effectivePaginationState = useMemo<PaginationState>(() => ({
    pageIndex: pagination?.pageIndex ?? paginationState.pageIndex,
    pageSize: paginationState.pageSize,
  }), [pagination?.pageIndex, paginationState.pageIndex, paginationState.pageSize])
  // Report the widths the user set, not the computed flex/auto widths: a caller that
  // stores this and passes it back as `columnSizing` must not pin computed widths.
  const onColumnSizingChangeRef = useRef(onColumnSizingChange)
  onColumnSizingChangeRef.current = onColumnSizingChange
  const reportedUserSizing = useRef(userSizing)
  useEffect(() => {
    if (reportedUserSizing.current === userSizing) return
    reportedUserSizing.current = userSizing
    onColumnSizingChangeRef.current?.(userSizing)
  }, [userSizing])

  const paginationStateRef = useRef(paginationState)
  paginationStateRef.current = paginationState

  const persistedState = useMemo(() => ({
    sizing: userSizing,
    columnOrder,
    columnPinning,
    columnVisibility: effectiveColumnVisibility,
    sorting,
    columnFilters: effectiveColumnFilters,
    globalFilter: effectiveGlobalFilter,
    pageSize: effectivePaginationState.pageSize,
  }), [
    userSizing,
    columnOrder,
    columnPinning,
    effectiveColumnVisibility,
    sorting,
    effectiveColumnFilters,
    effectiveGlobalFilter,
    effectivePaginationState.pageSize,
  ])

  useGridStatePersistence({
    tableKey,
    statePersistence,
    enablePagination,
    externalColumnFilters,
    externalGlobalFilter,
    externalColumnVisibility: visibilityState,
    setSizing,
    setColumnOrder,
    setColumnPinning,
    setInternalColumnVisibility,
    setSorting,
    setInternalFilters,
    setInternalGlobal,
    setPaginationState,
    onSortingChange,
    onColumnFiltersChange,
    onGlobalFilterChange,
    onColumnVisibilityChange,
    persistedState,
  })

  const searchableFilterFn = useSearchableFilterFn<T>(searchableColumns)
  const enrichedColumns = useMemo(() => {
    const withFilters = enrichFilterColumns(columns)
    return enableBackendQuery ? applyBackendColumnOptions(withFilters) : withFilters
  }, [columns, enableBackendQuery])

  useDataStoreSubscription(dataStore)
  const queryState = useDataStoreQueryState(dataStore)

  const effectiveManualSorting = manualSorting || enableBackendQuery
  const effectiveManualFiltering = manualFiltering || enableBackendQuery
  const effectivePageCount = enableBackendQuery && enablePagination
    ? pagination?.pageCount ?? Math.ceil(queryState.total / effectivePaginationState.pageSize)
    : pagination?.pageCount

  const table = useTable<GridKitTableFeatures, T>({
    // Escape hatch — spread first so explicit props below always win
    ...tableOptions,
    // When dataStore is active, data is irrelevant — the DataStore row model
    // reads directly from the store. Pass empty array to satisfy the type.
    data: dataStore ? ([] as T[]) : data,
    columns: enrichedColumns,
    getRowId,
    features: gridKitFeatures,
    dataStore,
    state: {
      sorting,
      columnFilters: effectiveColumnFilters,
      globalFilter: effectiveGlobalFilter,
      columnVisibility: effectiveColumnVisibility,
      columnSizing: sizing,
      columnPinning,
      ...(enableColumnReordering ? { columnOrder } : {}),
      ...(enablePagination ? { pagination: effectivePaginationState } : {}),
      ...((enableExpanding || enableGrouping) ? { expanded } : {}),
      ...(enableGrouping ? { grouping: effectiveGrouping } : {}),
    },
    manualSorting: effectiveManualSorting,
    manualFiltering: effectiveManualFiltering,
    enableGrouping,
    manualGrouping: !enableGrouping,
    manualPagination: !enablePagination || enableBackendQuery || !!pagination?.pageCount,
    pageCount: effectivePageCount,

    onSortingChange: (updater) => {
      setSorting((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater
        onSortingChange?.(next)
        return next
      })
    },
    onColumnFiltersChange: (updater) => {
      const next =
        typeof updater === 'function' ? updater(effectiveColumnFilters) : updater
      if (externalColumnFilters === undefined) setInternalFilters(next)
      onColumnFiltersChange?.(next)
    },
    onGlobalFilterChange: (updater) => {
      const next = typeof updater === 'function' ? updater(effectiveGlobalFilter) : updater
      if (externalGlobalFilter === undefined) setInternalGlobal(next as string)
      onGlobalFilterChange?.(next as string)
    },
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === 'function' ? updater(effectiveColumnVisibility) : updater
      if (visibilityState === undefined) setInternalColumnVisibility(next)
      onColumnVisibilityChange?.(next)
    },
    onColumnSizingChange: setSizing,
    onPaginationChange: enablePagination
      ? (updater) => {
          const currentPaginationState = paginationStateRef.current
          const prev = isPageIndexControlled
            ? { pageIndex: pagination?.pageIndex ?? currentPaginationState.pageIndex, pageSize: currentPaginationState.pageSize }
            : currentPaginationState
          const next = typeof updater === 'function' ? updater(prev) : updater
          if (isPageIndexControlled) {
            paginationStateRef.current = { ...currentPaginationState, pageSize: next.pageSize }
            setPaginationState((current) => ({ ...current, pageSize: next.pageSize }))
          } else {
            paginationStateRef.current = next
            setPaginationState(next)
          }
          if (tableKey && syncState) update(tableKey, { pagination: next })
          pagination?.onPageChange?.(next.pageIndex, next.pageSize)
        }
      : undefined,

    onColumnPinningChange: (updater) => {
      setColumnPinning((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater
        onColumnPinningChange?.(next)
        return next
      })
    },
    onColumnOrderChange: enableColumnReordering
      ? (updater) => {
          setColumnOrder((prev) => {
            const next = typeof updater === 'function' ? updater(prev) : updater
            onColumnOrderChange?.(next)
            return next
          })
        }
      : undefined,
    onGroupingChange: enableGrouping ? (updater) => {
      const next = typeof updater === 'function' ? updater(effectiveGrouping) : updater
      onGroupingChange?.(next)
      if (externalGrouping === undefined) setInternalGrouping(next)
    } : undefined,
    onExpandedChange: (enableExpanding || enableGrouping) ? setExpanded : undefined,
    getSubRows,
    autoResetExpanded: false,
    // Explicitly derive canExpand from source data so depth-N rows show the
    // toggle button even before their children have been loaded into subRows
    // by the filtered/sorted row models.
    getRowCanExpand: getSubRows
      ? (row) => {
          const subs = getSubRows(row.original as T, row.index)
          return Array.isArray(subs) && subs.length > 0
        }
      : undefined,

    globalFilterFn:
      (searchableFilterFn as FilterFn<T> | undefined) ??
      (defaultGlobalFilterFn as unknown as FilterFn<T>),
    enableColumnResizing,
    columnResizeMode,
    enableSorting,
    enableMultiSort,
    maxMultiSortColCount,
    enableColumnFilters,
  })

  const handleGlobalFilterChange = useCallback(
    (value: string) => {
      table.setGlobalFilter(value)
      if (externalGlobalFilter === undefined) {
        setInternalGlobal(value)
      }
      onGlobalFilterChange?.(value)
      if (tableKey && syncState) update(tableKey, { searchTerm: value })
    },
    [table, externalGlobalFilter, onGlobalFilterChange, tableKey, syncState, update],
  )

  useEffect(() => {
    if (!tableReadyCalled.current && onTableReady) {
      tableReadyCalled.current = true
      onTableReady(table)
    }
  }, [table, onTableReady])

  useBackendCapabilitiesWarning({
    enabled: enableBackendQuery,
    dataStore,
    enableSorting,
    enableMultiSort,
    enablePagination,
    hasColumnFilters: effectiveColumnFilters.length > 0 || enableColumnFilters,
    hasGlobalFilter: !!effectiveGlobalFilter,
  })

  useBackendQuerySync({
    enabled: enableBackendQuery,
    dataStore,
    table,
    columnFilters: effectiveColumnFilters,
    globalFilter: effectiveGlobalFilter,
    sorting,
    enablePagination,
    paginationState: effectivePaginationState,
    setPaginationState,
    isPageIndexControlled,
    tableKey,
    syncState,
    updatePersistedPagination: update,
    pagination,
  })

  return {
    table,
    pagination: effectivePaginationState,
    globalFilter: effectiveGlobalFilter,
    handleGlobalFilterChange,
    queryState,
  }
}
