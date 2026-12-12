import React from 'react'
import type { HeaderGroup, Table } from '@/core/engine/tanstack/gridKitTable'
import { cn } from '@/lib/utils'
import type {
  DataGridClassNames,
  HeaderGroupLayout,
  TableViewConfig,
} from '@/types'
import { DataGridHeaderLayout } from '@/core/table/DataGridHeaderLayout'
import { DataGridFilterRow } from '@/core/table/DataGridFilterRow'
import type { TableLayoutModel } from '@/core/table/layout/tableLayoutTypes'

interface TableHeaderProps<T extends object>
  extends Pick<
    TableViewConfig<T>,
    | 'enableColumnResizing'
    | 'enableColumnFilters'
    | 'customFilterComponents'
    | 'filterDisplay'
    | 'bordered'
    | 'enableColumnPinning'
    | 'enableColumnMenu'
    | 'renderColumnMenu'
    | 'headerHeight'
  > {
  layout: TableLayoutModel<T>
  headerGroups: HeaderGroup<T>[]
  table: Table<T>
  showHeader: boolean
  virtual: boolean
  headerGroupLayout: HeaderGroupLayout
  classNames?: DataGridClassNames
  styles?: import('@/types').DataGridStyles
  headerScrollRef: React.RefObject<HTMLDivElement | null>
  onCenterWheel?: React.WheelEventHandler<HTMLDivElement>
}

export function TableHeader<T extends object>({
  layout,
  headerGroups,
  table,
  showHeader,
  enableColumnResizing,
  enableColumnFilters,
  customFilterComponents,
  filterDisplay,
  bordered,
  virtual,
  headerGroupLayout,
  enableColumnPinning,
  enableColumnMenu,
  renderColumnMenu,
  headerHeight,
  classNames,
  styles,
  headerScrollRef,
  onCenterWheel,
}: TableHeaderProps<T>) {
  if (!showHeader) return null

  // One header row over all columns, ordered [start][center][end]; pinned segments are sticky inside
  // the header scroller, whose scrollLeft mirrors the body (docs/design/sticky-pinning.md §4.4).
  const showFilterRow = enableColumnFilters && filterDisplay !== 'icon' && !enableColumnMenu

  return (
    <div className={cn('gridkit-header', classNames?.header)} style={styles?.header}>
      <div
        ref={headerScrollRef}
        className="gridkit-header-scroll"
        style={{ overflow: 'hidden' }}
        onWheel={onCenterWheel}
      >
        <div style={{ width: layout.totalWidth, minWidth: '100%' }}>
          <DataGridHeaderLayout
            headerGroups={headerGroups}
            table={table}
            visibleLeafColumns={layout.columns}
            enableColumnResizing={enableColumnResizing}
            enableColumnFilters={enableColumnFilters}
            customFilterComponents={customFilterComponents}
            filterDisplay={filterDisplay}
            bordered={bordered}
            tableWidthMode={layout.tableWidthMode}
            stickySegments={layout.pinnedSticky}
            headerGroupLayout={headerGroupLayout}
            headerHeight={headerHeight}
            enableColumnReordering={layout.reorderEnabled}
            enableColumnPinning={enableColumnPinning}
            enableColumnMenu={enableColumnMenu}
            renderColumnMenu={renderColumnMenu}
            classNames={classNames}
          />
          {showFilterRow && (
            <DataGridFilterRow
              visibleLeafColumns={layout.columns}
              table={table}
              virtual={virtual}
              bordered={bordered}
              tableWidthMode={layout.tableWidthMode}
              stickySegments={layout.pinnedSticky}
              customFilterComponents={customFilterComponents}
            />
          )}
        </div>
      </div>
    </div>
  )
}
