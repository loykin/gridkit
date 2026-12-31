import { useMemo, useState } from 'react'
import type {
  DataGridColumnDef,
  DataGridProps,
  GridKitCoreProps,
} from '@loykin/gridkit'
import {
  DataGrid,
  DataGridCard,
  DataGridDrag,
  DataGridInfinity,
  DataGridList,
  DragHandleCell,
  ExpandToggleCell,
  GlobalSearch,
  SelectFilter,
  TreeCell,
} from '@loykin/gridkit'
import type { ColumnFiltersState, SortingState } from '@tanstack/react-table'
import { ArrowDownToLine, GripVertical, LayoutGrid, List, ListTree, PanelBottomOpen, Rows3, Table2 } from 'lucide-react'
import { ALL_DATA, type Employee } from '../data/employees'

const PEOPLE = ALL_DATA.slice(0, 120)
const HEIGHT = 420
const GROUPING = ['department']
const PAGE = 40

const STATUS_CLASS: Record<Employee['status'], string> = {
  Active: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  'On Leave': 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  Terminated: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
}

export function StatusBadge({ status }: { status: Employee['status'] }) {
  return (
    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_CLASS[status]}`}>
      {status}
    </span>
  )
}

// One column set for every view.
const columns: DataGridColumnDef<Employee>[] = [
  { accessorKey: 'name', header: 'Name', meta: { flex: 1.5 } },
  { accessorKey: 'department', header: 'Department', meta: { flex: 1, filterType: 'select' } },
  { accessorKey: 'role', header: 'Role', meta: { flex: 1 } },
  {
    accessorKey: 'status',
    header: 'Status',
    size: 120,
    meta: { filterType: 'select' },
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  {
    accessorKey: 'salary',
    header: 'Salary',
    size: 110,
    meta: { align: 'right' },
    cell: ({ row }) => `$${row.original.salary.toLocaleString()}`,
  },
]

const controlColumn = (id: string, cell: DataGridColumnDef<Employee>['cell']): DataGridColumnDef<Employee> => ({
  id,
  size: 40,
  enableResizing: false,
  enableSorting: false,
  header: () => null,
  cell,
})

// The same columns, plus the control each view needs.
const detailColumns = [controlColumn('expand', ({ row }) => <ExpandToggleCell row={row} />), ...columns]
const dragColumns = [controlColumn('drag', () => <DragHandleCell />), ...columns]
const treeColumns = columns.map((column): DataGridColumnDef<Employee> =>
  'accessorKey' in column && column.accessorKey === 'name'
    ? { ...column, cell: ({ row }) => <TreeCell row={row}>{row.original.name}</TreeCell> }
    : column,
)

// Reporting lines inside each department: Director > Manager > Lead > everyone else.
const REPORTS_TO: Record<string, string> = { Manager: 'Director', Lead: 'Manager' }
const managerOf = new Map<number, number>()
PEOPLE.forEach((person, index) => {
  if (person.role === 'Director') return
  const boss = REPORTS_TO[person.role] ?? 'Lead'
  const bosses = PEOPLE.filter((p) => p.department === person.department && p.role === boss)
  managerOf.set(person.id, bosses[index % bosses.length]!.id)
})

const SORTS: { label: string; value: string; sorting: SortingState }[] = [
  { label: 'Default order', value: '', sorting: [] },
  { label: 'Salary, high to low', value: 'salary:desc', sorting: [{ id: 'salary', desc: true }] },
  { label: 'Salary, low to high', value: 'salary:asc', sorting: [{ id: 'salary', desc: false }] },
  { label: 'Department', value: 'department:asc', sorting: [{ id: 'department', desc: false }] },
]

const sortKey = (sorting: SortingState) =>
  sorting.map((s) => `${s.id}:${s.desc ? 'desc' : 'asc'}`).join(',')

const VIEWS = [
  { id: 'table', label: 'Table', icon: Table2 },
  { id: 'grouped', label: 'Grouped table', icon: Rows3 },
  { id: 'tree', label: 'Tree', icon: ListTree },
  { id: 'detail', label: 'Detail rows', icon: PanelBottomOpen },
  { id: 'drag', label: 'Drag to reorder', icon: GripVertical },
  { id: 'infinite', label: 'Infinite scroll', icon: ArrowDownToLine },
  { id: 'card', label: 'Cards', icon: LayoutGrid },
  { id: 'list', label: 'List', icon: List },
] as const

type ViewId = (typeof VIEWS)[number]['id']

type SharedProps = Required<Pick<GridKitCoreProps<Employee>, 'data' | 'getRowId'>> & Pick<
  GridKitCoreProps<Employee>,
  | 'initialSorting' | 'onSortingChange' | 'columnFilters' | 'onColumnFiltersChange'
  | 'globalFilter' | 'onGlobalFilterChange' | 'headerLeft' | 'headerRight'
> & Pick<DataGridProps<Employee>, 'columns'>

function PersonCard({ person }: { person: Employee }) {
  return (
    <div className="flex min-h-28 flex-col justify-between rounded-md border border-border bg-background p-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{person.name}</p>
          <p className="truncate text-xs text-muted-foreground">{person.role}</p>
        </div>
        <StatusBadge status={person.status} />
      </div>
      <div className="flex items-end justify-between border-t border-border pt-2 text-xs">
        <span className="text-muted-foreground">{person.department}</span>
        <span className="font-semibold">${person.salary.toLocaleString()}</span>
      </div>
    </div>
  )
}

function PersonItem({ person }: { person: Employee }) {
  return (
    <div className="flex items-center gap-4 border-b border-border px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{person.name}</p>
        <p className="truncate text-xs text-muted-foreground">{person.role} · {person.department}</p>
      </div>
      <span className="text-sm text-muted-foreground">${person.salary.toLocaleString()}</span>
      <StatusBadge status={person.status} />
    </div>
  )
}

function PersonDetail({ person }: { person: Employee }) {
  return (
    <dl className="flex gap-10 px-12 py-3 text-xs">
      {[['Employee ID', person.id], ['Start date', person.startDate], ['Score', person.score]].map(([label, value]) => (
        <div key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

const KEEP_PARENTS = { filterFromLeafRows: true }

function TreeView(shared: SharedProps) {
  const { data } = shared
  const reports = useMemo(() => {
    const map = new Map<number | undefined, Employee[]>()
    for (const person of data) {
      const manager = managerOf.get(person.id)
      map.set(manager, [...(map.get(manager) ?? []), person])
    }
    return map
  }, [data])
  return (
    <DataGrid
      {...shared}
      data={reports.get(undefined)}
      columns={treeColumns}
      enableExpanding
      getSubRows={(person) => reports.get(person.id)}
      // Keep the managers of a match, so it stays in its place in the tree.
      tableOptions={KEEP_PARENTS}
      onTableReady={(table) => table.toggleAllRowsExpanded(true)}
      tableHeight={HEIGHT}
    />
  )
}

/** Stands in for a server that returns pages in the requested order. */
function InfiniteView(shared: SharedProps) {
  const { data, initialSorting } = shared
  const [loaded, setLoaded] = useState(PAGE)
  const [isFetching, setIsFetching] = useState(false)
  const sort = initialSorting?.[0]
  const pages = useMemo(() => {
    const key = sort?.id as keyof Employee | undefined
    if (!key) return data.slice(0, loaded)
    const direction = sort?.desc ? -1 : 1
    return [...data]
      .sort((a, b) => direction * (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0))
      .slice(0, loaded)
  }, [data, loaded, sort?.id, sort?.desc])

  return (
    <DataGridInfinity
      {...shared}
      data={pages}
      tableHeight={HEIGHT}
      hasNextPage={loaded < data.length}
      isFetchingNextPage={isFetching}
      fetchNextPage={() => {
        if (isFetching) return
        setIsFetching(true)
        setTimeout(() => {
          setLoaded((count) => count + PAGE)
          setIsFetching(false)
        }, 400)
      }}
    />
  )
}

function renderView(view: ViewId, shared: SharedProps, setPeople: (people: Employee[]) => void) {
  switch (view) {
    case 'table':
      return <DataGrid key="table" {...shared} tableHeight={HEIGHT} />
    case 'grouped':
      return (
        <DataGrid
          key="grouped"
          {...shared}
          enableGrouping
          grouping={GROUPING}
          onTableReady={(table) => table.toggleAllRowsExpanded(true)}
          tableHeight={HEIGHT}
        />
      )
    case 'tree':
      return <TreeView {...shared} />
    case 'detail':
      return (
        <DataGrid
          key="detail"
          {...shared}
          columns={detailColumns}
          renderDetailRow={(row) => <PersonDetail person={row.original} />}
          tableHeight={HEIGHT}
        />
      )
    case 'drag':
      return (
        <DataGridDrag
          {...shared}
          columns={dragColumns}
          // Rows keep the order they are dragged into, so no sorting here.
          initialSorting={undefined}
          onRowReorder={setPeople}
          tableHeight={HEIGHT}
        />
      )
    case 'infinite':
      return <InfiniteView {...shared} />
    case 'card':
      return (
        <DataGridCard
          {...shared}
          containerHeight={HEIGHT}
          minCardWidth={220}
          renderCard={(row) => <PersonCard person={row.original} />}
        />
      )
    case 'list':
      return (
        <DataGridList
          {...shared}
          containerHeight={HEIGHT}
          renderItem={(row) => <PersonItem person={row.original} />}
        />
      )
  }
}

export function DatasetViewsDemo() {
  const [view, setView] = useState<ViewId>('table')
  const [people, setPeople] = useState(PEOPLE)
  // Kept outside the views, so switching carries them over.
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [globalFilter, setGlobalFilter] = useState('')

  const currentSort = sortKey(sorting)

  const shared: SharedProps = {
    data: people,
    columns,
    getRowId: (person) => String(person.id),
    initialSorting: sorting,
    onSortingChange: setSorting,
    columnFilters,
    onColumnFiltersChange: setColumnFilters,
    globalFilter,
    onGlobalFilterChange: setGlobalFilter,
    headerLeft: (table) => (
      <>
        <SelectFilter table={table} columnId="department" label="Department" />
        <SelectFilter table={table} columnId="status" label="Status" />
        <select
          aria-label="Sort"
          disabled={view === 'drag'}
          value={view === 'drag' ? '' : currentSort}
          onChange={(event) =>
            table.setSorting(SORTS.find((sort) => sort.value === event.target.value)?.sorting ?? [])
          }
          className="h-8 rounded border border-border bg-background px-2 text-xs disabled:opacity-50"
        >
          {SORTS.map((sort) => <option key={sort.value} value={sort.value}>{sort.label}</option>)}
          {!SORTS.some((sort) => sort.value === currentSort) && (
            <option value={currentSort}>Sorted by {sorting.map((s) => s.id).join(', ')}</option>
          )}
        </select>
      </>
    ),
    headerRight: (table) => (
      <>
        <span data-testid="dataset-count" className="whitespace-nowrap text-xs text-muted-foreground">
          {table.getFilteredRowModel().flatRows.length} of {people.length}
        </span>
        <GlobalSearch table={table} placeholder="Search people..." />
      </>
    ),
  }

  return (
    <div className="flex flex-col gap-3 p-3">
      <div role="group" aria-label="View" className="flex flex-wrap gap-1">
        {VIEWS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              view === id
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>
      {renderView(view, shared, setPeople)}
    </div>
  )
}
