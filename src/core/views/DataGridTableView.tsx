import React, { useState, useCallback, useLayoutEffect, useMemo } from 'react'
import { type Row, type Table } from '@/core/engine/tanstack/gridKitTable'
import { cn } from '@/lib/utils'
import { useIcons } from '@/core/IconsContext'
import { useGridKitLabels } from '@/core/LabelsContext'
import { useTableViewMetrics } from '@/core/TableViewMetricsContext'
import { ScrollTable } from '@/core/table/ScrollTable'
import type { DataGridStyles, TableViewConfig } from '@/types'
import { useTableScrollSync } from '@/core/hooks/useTableScrollSync'
import { hasOverflow, useScrollMetric, useScrollResize, type ScrollDimensions } from '@/core/hooks/useScrollResize'
import { useRowVirtualizer } from '@/core/hooks/useRowVirtualizer'
import { useActionMenu } from '@/core/hooks/useActionMenu'
import { useGridKeyboardNavigation } from '@/core/hooks/useGridKeyboardNavigation'
import { DataGridBody } from '@/core/table/DataGridBody'
import { buildTableLayoutModel } from '@/core/table/layout/buildTableLayoutModel'
import { DetailRowContext } from '@/features/expanding/DetailRowContext'
import { EditingCellContext } from '@/features/editing/EditingCellContext'
import { ActionMenuPopup } from './table/ActionMenuPopup'
import { TableHeader } from './table/TableHeader'
import { TableScrollbars } from './table/TableScrollbars'

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

export interface DataGridTableViewProps<T extends object> extends Omit<
  TableViewConfig<T>,
  'headerHeight' | 'rowHeight' | 'estimateRowHeight'
> {
  table: Table<T>
  rows: Row<T>[]
  containerRef: React.RefObject<HTMLDivElement | null>
  loadMoreRef?: React.RefObject<HTMLDivElement | null>
  isFetchingNextPage?: boolean
  /**
   * Called after each render so the parent can update column auto-sizing
   * based on newly rendered (possibly virtual) rows.
   */
  onMeasureColumns?: () => void
  fillParent?: boolean
  styles?: DataGridStyles
}

// ─────────────────────────────────────────────────────────────────────────────
// DataGridTableView (main)
// ─────────────────────────────────────────────────────────────────────────────

const selectVScroll = (d?: ScrollDimensions) => !!d && hasOverflow(d.scrollHeight, d.clientHeight)
const selectWidth = (d?: ScrollDimensions) => d?.width

export function DataGridTableView<T extends object>({
  table,
  rows,
  containerRef,
  isLoading,
  emptyMessage,
  emptyContent,
  showHeader = true,
  headerGroupLayout = 'padded',
  onRowClick,
  rowCursor,
  enableColumnResizing = true,
  enableColumnFilters = false,
  customFilterComponents,
  filterDisplay = 'row',
  tableHeight,
  maxTableHeight,
  minTableHeight,
  fillContainer,
  fillParent,
  tableWidthMode = 'spacer',
  overscan = 10,
  loadMoreRef,
  isFetchingNextPage,
  bordered = false,
  enableColumnReordering = false,
  enableColumnPinning = false,
  enableColumnMenu = false,
  renderColumnMenu,
  renderDetailRow,
  renderGroupRow,
  onCellValueChange,
  onMeasureColumns,
  enableKeyboardNavigation = false,
  classNames,
  styles,
}: DataGridTableViewProps<T>) {
  const metrics = useTableViewMetrics()
  const labels = useGridKitLabels()
  const effectiveEmptyMessage = emptyMessage ?? labels.noData

  const headerGroups = table.getHeaderGroups()
  const visibleLeafColumns = table.getVisibleLeafColumns()

  // ── Master-Detail state ─────────────────────────────────────────────────
  const [expandedDetailRows, setExpandedDetailRows] = useState<Set<string>>(new Set())
  const detailRowCtx = useMemo(
    () => ({
      expandedRows: expandedDetailRows,
      toggleRow: (rowId: string) =>
        setExpandedDetailRows((prev) => {
          const next = new Set(prev)
          if (next.has(rowId)) next.delete(rowId)
          else next.add(rowId)
          return next
        }),
    }),
    [expandedDetailRows],
  )

  // ── Inline editing state ────────────────────────────────────────────────
  const [editingCellId, setEditingCellId] = useState<string | null>(null)
  const editingCtx = useMemo(
    () => ({
      editingCellId,
      startEdit: (cellId: string) => setEditingCellId(cellId),
      stopEdit: () => setEditingCellId(null),
      commitEdit: (rowId: string, columnId: string, value: unknown) => {
        onCellValueChange?.(rowId, columnId, value)
        setEditingCellId(null)
      },
    }),
    [editingCellId, onCellValueChange],
  )

  const icons = useIcons()

  // ── Action menu ────────────────────────────────────────────────────────────
  const {
    open: actionMenuOpen,
    setOpen: setActionMenuOpen,
    activeRow,
    anchorRef,
    trigger: handleActionTrigger,
  } = useActionMenu<T>()

  const actionCol = visibleLeafColumns.find((col) => col.columnDef.meta?.actions != null)
  const actionItems = actionCol && activeRow ? actionCol.columnDef.meta!.actions!(activeRow) : []

  // ── Scroll sync ────────────────────────────────────────────────────────────
  const { headerScrollRef, bodyScrollRef, syncScroll } = useTableScrollSync()
  const hasFixedTableHeight = tableHeight != null && tableHeight !== 'auto'
  const hasFixedScrollContainer =
    hasFixedTableHeight || fillParent === true || fillContainer === true

  // ── Virtualizer ────────────────────────────────────────────────────────────
  const { virtual, virtualizer: rowVirtualizer } = useRowVirtualizer({
    rows,
    enabled: hasFixedScrollContainer && !isLoading,
    containerRef: bodyScrollRef,
    estimateSize: metrics.estimateRowHeight,
    overscan,
  })
  const keyboard = useGridKeyboardNavigation({
    enabled: enableKeyboardNavigation,
    rows,
    table,
    containerRef,
    rowVirtualizer: virtual ? rowVirtualizer : undefined,
    editingCellId,
    startEdit: editingCtx.startEdit,
    stopEdit: editingCtx.stopEdit,
  })

  // ── After each render, recompute column widths before the browser paints ─────
  useLayoutEffect(() => {
    onMeasureColumns?.()
  })

  // ── Track vertical scroll visibility and viewport width of the body scroller ──
  const scrollMetrics = useScrollResize(bodyScrollRef)
  const hasVScroll = useScrollMetric(scrollMetrics, selectVScroll)
  const viewportWidth = useScrollMetric(scrollMetrics, selectWidth)

  // Hold the sticky decision while a column is being resized: flipping it mid-drag would move the
  // column out from under the pointer. It is re-evaluated when the resize ends.
  const isResizing = !!table.state.columnResizing.isResizingColumn
  const heldStickyRef = React.useRef<boolean | undefined>(undefined)
  const layout = buildTableLayoutModel({
    visibleLeafColumns,
    tableWidthMode,
    enableColumnReordering,
    hasVScroll,
    viewportWidth,
    pinnedSticky: isResizing ? heldStickyRef.current : undefined,
  })
  heldStickyRef.current = layout.pinnedSticky

  // The shell supplies the frame ceiling. A non-shrinking header and
  // shrinkable body divide that space without measuring the resulting layout.
  const frameLayout: React.CSSProperties = fillParent || (fillContainer && !hasFixedTableHeight)
    ? { display: 'flex', flexDirection: 'column', minHeight: 0, flex: fillParent ? '1 1 auto' : undefined }
    : {}

  // Body wrapper: fixed height when tableHeight is set so hscroll stays inside
  const toCSS = (v: string | number) => (typeof v === 'number' ? `${v}px` : v)
  const bodyWrapperStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
    ...(hasFixedTableHeight
      ? { height: toCSS(tableHeight as string | number) }
      : fillParent
        ? { flex: '1 1 auto', minHeight: 0 }
        : fillContainer
          ? { flex: '0 1 auto', minHeight: 0 }
          : maxTableHeight != null
            ? { maxHeight: toCSS(maxTableHeight) }
            : {}),
    ...(minTableHeight != null ? { minHeight: toCSS(minTableHeight) } : {}),
  }

  // Body scroll element: fills remaining space after hscroll takes its height
  const bodyStyle: React.CSSProperties = {
    flex: 1,
    minHeight: 0,
    overflow: 'auto',
  }

  const handleHeaderWheel = useCallback(
    (event: React.WheelEvent<HTMLDivElement>) => {
      const el = bodyScrollRef.current
      if (!el) return

      const horizontalDelta =
        Math.abs(event.deltaX) >= Math.abs(event.deltaY) || event.shiftKey
          ? event.deltaX || event.deltaY
          : 0
      if (horizontalDelta === 0) return

      event.preventDefault()
      el.scrollLeft += horizontalDelta
    },
    [bodyScrollRef],
  )

  return (
    <>
      {/*
        Outer wrapper — containerRef:
          - ResizeObserver target for useColumnSizing
          - querySelectorAll('[data-col-id]') finds cells in both header and body
      */}
      <div
        ref={containerRef}
        style={{
          position: 'relative',
          width: '100%',
          minWidth: 0,
          isolation: 'isolate',
          contain: 'layout paint',
          ...frameLayout,
          ...styles?.content,
        }}
        className={cn(
          'gridkit-container',
          classNames?.content,
        )}
        role="grid"
        aria-label={labels.grid}
        aria-rowcount={rows.length}
        aria-colcount={visibleLeafColumns.length}
      >
        {/* Header panel — one row of [start][center][end] segments; scrollLeft follows the body. */}
        <TableHeader
          layout={layout}
          headerGroups={headerGroups}
          table={table}
          showHeader={showHeader}
          enableColumnResizing={enableColumnResizing}
          enableColumnFilters={enableColumnFilters}
          customFilterComponents={customFilterComponents}
          filterDisplay={filterDisplay}
          bordered={bordered}
          virtual={virtual}
          headerGroupLayout={headerGroupLayout}
          headerHeight={metrics.headerHeight}
          enableColumnPinning={enableColumnPinning}
          enableColumnMenu={enableColumnMenu}
          renderColumnMenu={renderColumnMenu}
          classNames={classNames}
          styles={styles}
          headerScrollRef={headerScrollRef}
          onCenterWheel={handleHeaderWheel}
        />

        {/* Body scroll container + scrollbars */}
        <div
          className={cn(
            'gridkit-body-wrapper',
            fillContainer && !fillParent && 'gridkit-body-wrapper--fill',
            classNames?.body,
          )}
          style={{ ...bodyWrapperStyle, ...styles?.body }}
        >
          <div
            ref={bodyScrollRef}
            className={cn('gridkit-body-scroll', 'scrollbar-none')}
            style={{
              ...bodyStyle,
              scrollPaddingLeft: layout.scrollPadding.left,
              scrollPaddingRight: layout.scrollPadding.right,
            }}
            onScroll={syncScroll}
          >
            <ScrollTable data-virtualized={virtual && !isLoading ? 'true' : undefined} style={{ width: layout.totalWidth, minWidth: '100%' }}>
              <DetailRowContext value={detailRowCtx}>
                <EditingCellContext value={editingCtx}>
                  <DataGridBody
                    rows={rows}
                    table={table}
                    layout={layout}
                    rowVirtualizer={virtual ? rowVirtualizer : undefined}
                    isLoading={isLoading}
                    emptyMessage={effectiveEmptyMessage}
                    emptyContent={emptyContent}
                    onRowClick={onRowClick}
                    rowCursor={rowCursor}
                    bordered={bordered}
                    rowHeight={metrics.rowHeight}
                    onActionTrigger={actionCol ? handleActionTrigger : undefined}
                    renderDetailRow={renderDetailRow}
                    renderGroupRow={renderGroupRow}
                    classNames={classNames}
                    styles={styles}
                    focusedCell={keyboard.focusedCell}
                    activeFocusedCell={keyboard.activeFocusedCell}
                    columnIndexById={keyboard.columnIndexById}
                    onCellKeyDown={keyboard.handleCellKeyDown}
                    onCellFocus={keyboard.handleCellFocus}
                  />
                </EditingCellContext>
              </DetailRowContext>
            </ScrollTable>
            {loadMoreRef && (
              <div
                ref={loadMoreRef}
                className={cn('gridkit-table-load-more', classNames?.loadMore)}
                style={styles?.loadMore}
              >
                {isFetchingNextPage && icons.loading}
              </div>
            )}
          </div>

          <TableScrollbars
            metrics={scrollMetrics}
            bodyScrollRef={bodyScrollRef}
            horizontalStyle={layout.horizontalScrollbarStyle}
          />
        </div>
      </div>

      {/* Single shared action menu — custom positioned, no base-ui dependency */}
      {actionCol && actionMenuOpen && anchorRef.current && (
        <ActionMenuPopup anchor={anchorRef.current} onClose={() => setActionMenuOpen(false)}>
          {actionItems.map((item, i) => (
            <button
              key={i}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              data-variant={item.variant ?? 'default'}
              onClick={() => {
                item.onClick(activeRow!)
                setActionMenuOpen(false)
              }}
              className="gridkit-action-item"
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </ActionMenuPopup>
      )}
    </>
  )
}
