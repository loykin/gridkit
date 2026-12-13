import type React from 'react'
import type { CSSProperties } from 'react'
import type { Row, Table } from '@/core/engine/tanstack/gridKitTable'
import { cn } from '@/lib/utils'
import { showRowCursor } from '@/core/utils/showRowCursor'
import type { DataGridClassNames, DataGridStyles, TableViewConfig } from '@/types'
import type { GridFocusCell } from '@/core/hooks/useGridKeyboardNavigation'
import { DataGridBodyCell } from './DataGridBodyCell'
import { RowSegments } from './RowSegments'
import type { TableLayoutModel } from './layout/tableLayoutTypes'

interface DataGridBodyRowProps<T extends object>
  extends Pick<TableViewConfig<T>, 'onRowClick' | 'rowCursor' | 'bordered'> {
  row: Row<T>
  table: Table<T>
  layout: TableLayoutModel<T>
  style?: CSSProperties
  dataIndex?: number
  measureRef?: (node: Element | null) => void
  showSpacer?: boolean
  rowHeight?: number
  onActionTrigger?: (row: T, el: HTMLElement) => void
  isLastRow?: boolean
  classNames?: DataGridClassNames
  styles?: DataGridStyles
  rowIndex?: number
  focusedCell?: GridFocusCell
  activeFocusedCell?: GridFocusCell
  columnIndexById?: Map<string, number>
  onCellKeyDown?: ((event: React.KeyboardEvent<HTMLElement>, cell: GridFocusCell) => void) | undefined
  onCellFocus?: ((cell: GridFocusCell) => void) | undefined
}

export function DataGridBodyRow<T extends object>({
  row,
  table,
  layout,
  onRowClick,
  rowCursor,
  style,
  dataIndex,
  measureRef,
  showSpacer = false,
  bordered = false,
  rowHeight,
  onActionTrigger,
  isLastRow = false,
  classNames,
  styles,
  rowIndex,
  focusedCell,
  activeFocusedCell,
  columnIndexById,
  onCellKeyDown,
  onCellFocus,
}: DataGridBodyRowProps<T>) {
  const cellsByColumn = new Map(row.getVisibleCells().map((cell) => [cell.column.id, cell]))
  return (
    <div
      role="row"
      data-index={dataIndex}
      data-last={isLastRow ? 'true' : undefined}
      data-clickable={showRowCursor(onRowClick, rowCursor) ? 'true' : undefined}
      ref={measureRef}
      onClick={onRowClick ? () => onRowClick(row.original) : undefined}
      className={cn(
        'gridkit-row',
        classNames?.row,
      )}
      style={{ ...styles?.row, minHeight: rowHeight, ...style }}
    >
      <RowSegments
        layout={layout}
        showSpacer={showSpacer}
        renderCell={(column, { isLast, isFillCell }) => {
          const cell = cellsByColumn.get(column.id)
          if (!cell) return null
          return (
            <DataGridBodyCell
              key={cell.id}
              cell={cell}
              row={row}
              table={table}
              bordered={bordered}
              isLast={isLast}
              isFillCell={isFillCell}
              onActionTrigger={onActionTrigger}
              classNames={classNames}
              styles={styles}
              rowIndex={rowIndex}
              colIndex={columnIndexById?.get(cell.column.id)}
              focusedCell={focusedCell}
              activeFocusedCell={activeFocusedCell}
              onCellKeyDown={onCellKeyDown}
              onCellFocus={onCellFocus}
            />
          )
        }}
      />
    </div>
  )
}
