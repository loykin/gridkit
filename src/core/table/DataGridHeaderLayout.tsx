import type { Column, HeaderGroup, Table } from '@/core/engine/tanstack/gridKitTable'
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
} from '@dnd-kit/sortable'
import { cn } from '@/lib/utils'
import type { DataGridClassNames, HeaderGroupLayout, TableViewConfig, TableWidthMode } from '@/types'
import { buildHeaderLayoutPlan, type HeaderLayoutCell } from './buildHeaderLayoutPlan'
import { columnSegmentProps, splitColumnSegments, type ColumnSegment } from './columnSegments'
import { DataGridHeaderCellFrame, SortableDataGridHeaderCell } from './DataGridHeaderCell'

interface DataGridHeaderLayoutProps<T extends object>
  extends Pick<
    TableViewConfig<T>,
    | 'enableColumnResizing'
    | 'bordered'
    | 'enableColumnFilters'
    | 'filterDisplay'
    | 'enableColumnReordering'
    | 'enableColumnPinning'
    | 'enableColumnMenu'
    | 'renderColumnMenu'
    | 'customFilterComponents'
  > {
  headerGroups: HeaderGroup<T>[]
  table: Table<T>
  visibleLeafColumns?: Column<T>[]
  tableWidthMode?: TableWidthMode
  headerGroupLayout?: HeaderGroupLayout
  headerHeight?: number
  /** Whether pinned segments stick (see TableLayoutModel.pinnedSticky). */
  stickySegments?: boolean
  classNames?: DataGridClassNames
}

export function DataGridHeaderLayout<T extends object>({
  headerGroups,
  table,
  visibleLeafColumns: visibleLeafColumnsProp,
  enableColumnResizing,
  bordered,
  tableWidthMode = 'spacer',
  headerGroupLayout = 'padded',
  headerHeight = 36,
  enableColumnFilters,
  filterDisplay = 'row',
  enableColumnReordering = false,
  enableColumnPinning = false,
  enableColumnMenu = false,
  renderColumnMenu,
  customFilterComponents,
  stickySegments = true,
  classNames,
}: DataGridHeaderLayoutProps<T>) {
  const visibleLeafColumns = visibleLeafColumnsProp ?? table.getVisibleLeafColumns()
  const plan = buildHeaderLayoutPlan({
    headerGroups,
    visibleLeafColumns,
    layout: headerGroupLayout,
    rowHeight: headerHeight,
  })

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  )

  const handleDragEnd = (event: DragEndEvent) => {
    if (table.state.columnResizing.isResizingColumn) return
    const { active, over } = event
    if (!over || active.id === over.id) return
    const allColIds = table.getAllLeafColumns().map((col) => col.id)
    const oldIndex = allColIds.indexOf(String(active.id))
    const newIndex = allColIds.indexOf(String(over.id))
    if (oldIndex === -1 || newIndex === -1) return
    table.setColumnOrder(arrayMove(allColIds, oldIndex, newIndex))
  }

  const renderedCells = plan.cells.filter((cell) => cell.render)
  const segments = splitColumnSegments(visibleLeafColumns)
  // Only centre columns reorder; pinned headers keep their place (as with the former split regions).
  const sortableItems = segments.center.map((column) => column.id)

  const renderCell = (cell: HeaderLayoutCell<T>) => {
    const segmentColumns = segments[cell.segment]
    const isLast = segmentColumns[segmentColumns.length - 1]?.id === cell.header.column.id
    const commonProps = {
      header: cell.header,
      table,
      layoutCell: cell,
      bordered,
      tableWidthMode,
      isLast,
      classNames,
      enableColumnResizing,
      enableColumnFilters,
      filterDisplay,
      enableColumnPinning,
      enableColumnMenu,
      renderColumnMenu,
      customFilterComponents,
    }

    if (enableColumnReordering && cell.segment === 'center' && cell.isLeafHeader && !cell.isPlaceholder) {
      return <SortableDataGridHeaderCell key={cell.id} {...commonProps} disabled={false} />
    }
    return <DataGridHeaderCellFrame key={cell.id} {...commonProps} />
  }

  const renderSegment = (segment: ColumnSegment) => {
    const width = plan.segmentWidths[segment]
    if (segment !== 'center' && width === 0) return null
    return (
      <div key={segment} {...columnSegmentProps(segment, width, stickySegments)}>
        {renderedCells.filter((cell) => cell.segment === segment).map(renderCell)}
      </div>
    )
  }

  const content = (
    <div
      role="row"
      className={cn('gridkit-header-row', 'gridkit-header-layout')}
      data-header-group-layout={headerGroupLayout}
      style={{
        position: 'relative',
        display: 'flex',
        width: plan.width,
        minWidth: '100%',
        height: plan.height,
      }}
    >
      {renderSegment('start')}
      {renderSegment('center')}
      {renderSegment('end')}
    </div>
  )

  if (!enableColumnReordering) return content

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={sortableItems} strategy={horizontalListSortingStrategy}>
        {content}
      </SortableContext>
    </DndContext>
  )
}
