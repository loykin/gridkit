import type React from 'react'
import { flexRender, type Header, type Table } from '@/core/engine/tanstack/gridKitTable'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { cn } from '@/lib/utils'
import type { DataGridClassNames, TableViewConfig, TableWidthMode } from '@/types'
import type { HeaderLayoutCell } from './buildHeaderLayoutPlan'
import { SortIndicator } from '@/features/sorting/SortIndicator'
import { HeaderFilterControl } from '@/features/filters/components/HeaderFilterControl'
import { ColumnPinControl } from '@/features/pinning/ColumnPinControl'
import { ColumnMenuButton } from '@/features/menu/ColumnMenuButton'
import { ColumnResizeHandle } from '@/features/resizing/ColumnResizeHandle'
import { GRID_Z } from '@/core/stacking'

interface HeaderCellContentProps<T extends object> {
  header: Header<T, unknown>
  table: Table<T>
  enableColumnResizing?: boolean
  enableColumnFilters?: boolean
  filterDisplay?: 'row' | 'icon'
  enableColumnPinning?: boolean
  enableColumnMenu?: boolean
  renderColumnMenu?: TableViewConfig<T>['renderColumnMenu']
  customFilterComponents?: TableViewConfig<T>['customFilterComponents']
  dragHandleProps?: React.HTMLAttributes<HTMLSpanElement>
}

export function DataGridHeaderCellContent<T extends object>({
  header,
  table,
  enableColumnResizing,
  enableColumnFilters,
  filterDisplay = 'row',
  enableColumnPinning,
  enableColumnMenu,
  renderColumnMenu,
  customFilterComponents,
  dragHandleProps,
}: HeaderCellContentProps<T>) {
  const isLeafHeader = header.subHeaders.length === 0 && !header.isPlaceholder
  return (
    <>
      <span
        className="gridkit-header-cell-content"
        data-reorder-handle={dragHandleProps ? 'true' : undefined}
        {...dragHandleProps}
      >
        <span className="gridkit-header-cell-label">
          {header.isPlaceholder
            ? null
            : flexRender(header.column.columnDef.header, header.getContext())}
        </span>
        <SortIndicator header={header} />
      </span>

      {enableColumnMenu && isLeafHeader ? (
        <ColumnMenuButton
          col={header.column}
          table={table}
          enableColumnFilters={enableColumnFilters}
          enableColumnPinning={enableColumnPinning}
          customFilterComponents={customFilterComponents}
          renderColumnMenu={renderColumnMenu}
        />
      ) : (
        <>
          <HeaderFilterControl
            header={header}
            table={table}
            enabled={enableColumnFilters}
            filterDisplay={filterDisplay}
            customFilterComponents={customFilterComponents}
          />
          <ColumnPinControl header={header} enabled={enableColumnPinning} />
        </>
      )}
      <ColumnResizeHandle header={header} enabled={enableColumnResizing} />
    </>
  )
}

function getAriaSort<T extends object>(header: Header<T, unknown>) {
  const sorted = header.column.getIsSorted()
  if (sorted === 'asc') return 'ascending'
  if (sorted === 'desc') return 'descending'
  return undefined
}

function getHeaderCellStyle<T extends object>({
  layoutCell,
  isFillLast,
  transform,
  transition,
  isDragging,
}: {
  layoutCell: HeaderLayoutCell<T>
  isFillLast: boolean
  transform?: string
  transition?: string
  isDragging?: boolean
}): React.CSSProperties {
  // Positioned inside its own column segment (DataGridHeaderLayout); fill-last stretches to the
  // centre segment's right edge.
  const stretch = isFillLast && !layoutCell.pin

  return {
    position: 'absolute',
    top: layoutCell.top,
    left: layoutCell.left,
    right: stretch ? 0 : undefined,
    width: stretch ? undefined : layoutCell.width,
    minWidth: stretch ? layoutCell.width : undefined,
    height: layoutCell.height,
    display: 'flex',
    alignItems: 'center',
    overflow: 'hidden',
    zIndex: isDragging ? GRID_Z.headerCellDragging : GRID_Z.headerCell,
    ...(transform && { transform }),
    ...(transition && { transition }),
    ...(isDragging !== undefined && { opacity: isDragging ? 0.5 : 1 }),
  }
}

export interface HeaderCellFrameProps<T extends object> extends HeaderCellContentProps<T> {
  layoutCell: HeaderLayoutCell<T>
  bordered?: boolean
  tableWidthMode?: TableWidthMode
  isLast: boolean
  classNames?: DataGridClassNames
  styles?: import('@/types').DataGridStyles
  setNodeRef?: (node: HTMLElement | null) => void
  transform?: string
  transition?: string
  isDragging?: boolean
}


export function DataGridHeaderCellFrame<T extends object>({
  header,
  table,
  layoutCell,
  bordered,
  tableWidthMode = 'spacer',
  isLast,
  classNames,
  styles,
  setNodeRef,
  transform,
  transition,
  isDragging,
  enableColumnResizing,
  enableColumnFilters,
  filterDisplay,
  enableColumnPinning,
  enableColumnMenu,
  renderColumnMenu,
  customFilterComponents,
  dragHandleProps,
}: HeaderCellFrameProps<T>) {
  const isFillLast = tableWidthMode === 'fill-last' && isLast
  const { isLeafHeader, colSpan, rowSpan, isPlaceholder, pin } = layoutCell
  const canSort = isLeafHeader && header.column.getCanSort()
  const meta = header.column.columnDef.meta
  const align = meta?.headerAlign ?? meta?.align

  return (
    <div
      ref={setNodeRef}
      role="columnheader"
      aria-colspan={colSpan > 1 ? colSpan : undefined}
      aria-rowspan={rowSpan > 1 ? rowSpan : undefined}
      aria-sort={canSort ? getAriaSort(header) : undefined}
      aria-hidden={isPlaceholder ? 'true' : undefined}
      data-col-id={isLeafHeader ? header.column.id : undefined}
      data-header-id={header.id}
      data-sortable={canSort && !enableColumnMenu ? 'true' : undefined}
      data-header-group={isLeafHeader ? undefined : 'true'}
      data-placeholder={isPlaceholder ? 'true' : undefined}
      data-pinned={pin || undefined}
      data-align={isLeafHeader ? align : undefined}
      data-last-col={isLast ? 'true' : undefined}
      data-bordered={bordered ? 'true' : undefined}
      className={cn('gridkit-header-cell', classNames?.headerCell)}
      style={{ ...getHeaderCellStyle({
        layoutCell,
        isFillLast,
        transform,
        transition,
        isDragging,
      }), ...styles?.headerCell }}
      onClick={canSort && !enableColumnMenu ? header.column.getToggleSortingHandler() : undefined}
    >
      <DataGridHeaderCellContent
        header={header}
        table={table}
        enableColumnResizing={enableColumnResizing}
        enableColumnFilters={enableColumnFilters}
        filterDisplay={filterDisplay}
        enableColumnPinning={enableColumnPinning}
        enableColumnMenu={enableColumnMenu}
        renderColumnMenu={renderColumnMenu}
        customFilterComponents={customFilterComponents}
        dragHandleProps={dragHandleProps}
      />
    </div>
  )
}

type SortableDataGridHeaderCellProps<T extends object> = Omit<
  HeaderCellFrameProps<T>,
  'setNodeRef' | 'transform' | 'transition' | 'isDragging' | 'dragHandleProps'
> & {
  disabled: boolean
}

export function SortableDataGridHeaderCell<T extends object>({
  disabled,
  ...props
}: SortableDataGridHeaderCellProps<T>) {
  const isResizing = !!props.table.state.columnResizing.isResizingColumn
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: props.header.column.id,
    disabled: disabled || isResizing,
  })

  return (
    <DataGridHeaderCellFrame
      {...props}
      setNodeRef={setNodeRef}
      transform={CSS.Transform.toString(transform)}
      transition={transition}
      isDragging={isDragging}
      dragHandleProps={!disabled ? { ...attributes, ...listeners } : undefined}
    />
  )
}
