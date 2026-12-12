import type { CSSProperties } from 'react'
import type { Column, Table } from '@/core/engine/tanstack/gridKitTable'
import { cn } from '@/lib/utils'
import { Button } from '@/core/UIComponents'
import { useIcons } from '@/core/IconsContext'
import { useGridKitLabels } from '@/core/LabelsContext'
import { Input } from '@/core/UIComponents'
import type { TableViewConfig, TableWidthMode } from '@/types'
import { colStyle } from './tableUtils'
import { columnSegmentProps, segmentWidth, splitColumnSegments, type ColumnSegment } from './columnSegments'
import { SelectFilterCell } from '@/features/filters/components/SelectFilterCell'
import { MultiSelectFilterCell } from '@/features/filters/components/MultiSelectFilterCell'
import { NumberFilterPopover } from '@/features/filters/components/NumberFilterPopover'
import { DateFilterPopover } from '@/features/filters/components/DateFilterPopover'

interface DataGridFilterRowProps<T extends object> extends Pick<TableViewConfig<T>, 'bordered' | 'customFilterComponents'> {
  visibleLeafColumns: Column<T>[]
  table: Table<T>
  virtual: boolean
  tableWidthMode?: TableWidthMode
  stickySegments?: boolean
}

export function DataGridFilterRow<T extends object>({
  visibleLeafColumns,
  table,
  virtual,
  bordered,
  tableWidthMode = 'spacer',
  stickySegments = true,
  customFilterComponents,
}: DataGridFilterRowProps<T>) {
  const icons = useIcons()
  const labels = useGridKitLabels()
  const fillLast = tableWidthMode === 'fill-last'

  const segments = splitColumnSegments(visibleLeafColumns)

  const renderSegment = (segment: ColumnSegment) => {
    const columns = segments[segment]
    if (segment !== 'center' && columns.length === 0) return null
    return (
      <div key={segment} {...columnSegmentProps(segment, segmentWidth(columns), stickySegments)}>
        {columns.map((col, colIdx) => renderCell(col, colIdx === columns.length - 1))}
        {segment === 'center' && !virtual && tableWidthMode === 'spacer' && (
          <div role="columnheader" style={{ flex: 1, minWidth: 0, padding: 0 }} />
        )}
      </div>
    )
  }

  const renderCell = (col: Column<T>, isLast: boolean) => {
        const fillLastStyle: CSSProperties = fillLast && isLast && !col.getIsPinned()
          ? { flex: 1, width: 'auto' }
          : {}
        const ft = col.columnDef.meta?.filterType
        const CustomFilter = ft ? customFilterComponents?.[ft] : undefined
        const filterValue = (col.getFilterValue() ?? '') as string
        const cellStyle: CSSProperties = virtual
          ? { display: 'flex', alignItems: 'center', width: col.getSize(), ...fillLastStyle }
          : { ...colStyle(col), display: 'flex', alignItems: 'center', ...fillLastStyle }

        if (ft === false) {
          return (
            <div
              role="columnheader"
              key={col.id}
              data-last-col={isLast ? 'true' : undefined}
              className={cn(
                'gridkit-filter-cell',
                bordered && 'gridkit-filter-cell--bordered',
              )}
              style={cellStyle}
            />
          )
        }

        return (
          <div
            role="columnheader"
            key={col.id}
            data-last-col={isLast ? 'true' : undefined}
            className={cn(
              'gridkit-filter-cell',
              bordered && 'gridkit-filter-cell--bordered',
            )}
            style={cellStyle}
          >
            {CustomFilter ? (
              <CustomFilter
                column={col}
                table={table}
                value={col.getFilterValue()}
                onChange={(value) => col.setFilterValue(value)}
                backend={col.columnDef.meta?.backend}
              />
            ) : ft === 'select' ? (
              <SelectFilterCell col={col} table={table} />
            ) : ft === 'multi-select' ? (
              <MultiSelectFilterCell col={col} table={table} />
            ) : ft === 'number' ? (
              <NumberFilterPopover col={col} />
            ) : ft === 'date' || ft === 'date-range' || ft === 'datetime' || ft === 'datetime-range' ? (
              <DateFilterPopover col={col} mode={ft} />
            ) : (
              <div style={{ position: 'relative', width: '100%' }}>
                <Input
                  type="text"
                  placeholder={col.columnDef.meta?.filterParams?.placeholder ?? 'Filter…'}
                  value={filterValue}
                  onChange={(e) => col.setFilterValue(e.target.value || undefined)}
                  style={{ paddingRight: 24 }}
                />
                {filterValue && (
                  <Button
                    aria-label={labels.clearColumnFilter(col.id)}
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => col.setFilterValue(undefined)}
                    style={{ position: 'absolute', right: 2, top: '50%', transform: 'translateY(-50%)' }}
                  >
                    {icons.clearFilter}
                  </Button>
                )}
              </div>
            )}
          </div>
        )
  }

  return (
    <div
      role="row"
      className={cn('gridkit-filter-row')}
      style={{ display: 'flex', width: '100%', height: '36px' }}
    >
      {renderSegment('start')}
      {renderSegment('center')}
      {renderSegment('end')}
    </div>
  )
}
