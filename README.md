# @loykin/gridkit

React data grid and data views built on TanStack Table. Tables, lists, cards, chat timelines and your
own views share one set of columns, filters and data.

TanStack Table manages sorting, filtering and pagination state but renders no markup. GridKit renders
the header, filter controls, pagination, virtual scrolling, and loading, empty and error states. A
screen can switch from a table to cards and keep its columns, filters and data fetching unchanged.

![Views (table, list, card, chat, custom) on GridKitShell and one shared data layer (GridKit core around a TanStack Table instance), fed by a data array, a DataStore or a backend query; a custom view can also use the data layer without the shell](https://raw.githubusercontent.com/loykin/gridkit/master/docs/assets/architecture.svg)

MIT licensed. React 18 and 19. [npm](https://www.npmjs.com/package/@loykin/gridkit) ·
[playground](https://loykin.github.io/gridkit/)

## Installation

```bash
npm install @loykin/gridkit react react-dom @tanstack/react-table @tanstack/react-virtual
```

`@tanstack/react-table` holds the table state; `@tanstack/react-virtual` renders only the visible rows
when the height is bounded. Import the stylesheet once, in your app entry point:
`import '@loykin/gridkit/styles'`.

## Quick Start

```tsx
// users.tsx
import { DataGrid, type DataGridColumnDef } from '@loykin/gridkit'
import '@loykin/gridkit/styles'

type User = {
  id: number
  name: string
  email: string
}

// TanStack Table column definitions, with GridKit options under `meta`
export const columns: DataGridColumnDef<User>[] = [
  { accessorKey: 'id', header: 'ID' },
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'email', header: 'Email' },
]

export const rows: User[] = [
  { id: 1, name: 'Ada Lovelace', email: 'ada@example.com' },
  { id: 2, name: 'Grace Hopper', email: 'grace@example.com' },
]

export function UsersTable() {
  // A fixed height gives the table its own scroll area and turns on virtual scrolling.
  // Without it, the table grows with its rows.
  return <DataGrid data={rows} columns={columns} tableHeight={400} />
}
```

The same columns and rows as cards, with a search box. The search runs over the `columns` fields:

```tsx
import { DataGridCard, GlobalSearch } from '@loykin/gridkit'
import { columns, rows } from './users'

export function UsersCards() {
  return (
    <DataGridCard
      data={rows}
      columns={columns}
      headerLeft={(table) => <GlobalSearch table={table} />}
      // `row` is a TanStack Table row; your data object is `row.original`
      renderCard={(row) => (
        <div>
          <strong>{row.original.name}</strong>
          <div>{row.original.email}</div>
        </div>
      )}
    />
  )
}
```

## A fuller table

An admin user list with 500 rows: the user column stays pinned while the others scroll and resize, the
status column has its own renderer, and only the visible rows are in the DOM. Column filters, search,
checkbox selection and pagination work on the same table. This is the "Admin users" demo in the
[playground](https://loykin.github.io/gridkit/).

<img src="https://raw.githubusercontent.com/loykin/gridkit/master/docs/assets/admin-users.png" alt="Admin users table with a pinned user column, header filters, status badges, a search box, two selected rows and a pagination bar" width="720">

```tsx
import { useState } from 'react'
import {
  DataGrid,
  DataGridPaginationBar,
  GlobalSearch,
  type DataGridColumnDef,
} from '@loykin/gridkit'

type User = {
  id: number
  name: string
  team: string
  role: string
  status: 'Active' | 'On Leave' | 'Terminated'
  startDate: string
  salary: number
  score: number
}

const columns: DataGridColumnDef<User>[] = [
  { accessorKey: 'name', header: 'User', size: 170, meta: { pin: 'start', filterType: 'text' } },
  { accessorKey: 'team', header: 'Team', size: 150, meta: { filterType: 'select' } },
  { accessorKey: 'role', header: 'Role', size: 170, meta: { filterType: 'select' } },
  {
    accessorKey: 'status',
    header: 'Status',
    size: 140,
    meta: { filterType: 'select' },
    // Any React node; `row.original` is your data object
    cell: ({ row }) => <span className="badge" data-status={row.original.status}>{row.original.status}</span>,
  },
  { accessorKey: 'startDate', header: 'Start date', size: 150, meta: { filterType: 'date' } },
  {
    accessorKey: 'salary',
    header: 'Salary',
    size: 140,
    meta: { align: 'right', filterType: 'number' },
    cell: ({ row }) => `$${row.original.salary.toLocaleString()}`,
  },
  { accessorKey: 'score', header: 'Score', size: 120, meta: { align: 'right', filterType: 'number' } },
]

export function AdminUsers({ users }: { users: User[] }) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())

  const setSelected = (ids: string[], checked: boolean) =>
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (checked) next.add(id)
        else next.delete(id)
      }
      return next
    })

  return (
    <DataGrid
      data={users}
      columns={columns}
      enableColumnFilters
      filterDisplay="icon"
      pagination={{ pageSize: 100 }}
      tableHeight={360}
      checkboxConfig={{
        getRowId: (user) => String(user.id),
        selectedIds,
        onSelectAll: (rows, checked) => setSelected(rows.map((row) => String(row.original.id)), checked),
        onSelectOne: (id, checked) => setSelected([id], checked),
      }}
      headerRight={(table) => <GlobalSearch table={table} placeholder="Search users..." />}
      footer={(table) => <DataGridPaginationBar table={table} pageSizes={[50, 100, 200]} />}
    />
  )
}
```

## Components

| Component | Renders |
|---|---|
| `DataGrid` | Table |
| `DataGridInfinity` | Table that loads the next page on scroll |
| `DataGridDrag` | Table with drag-to-reorder rows |
| `DataGridList` | List with your own item renderer |
| `DataGridCard` | Responsive card grid |
| `DataGridChat` | Message timeline that loads older items at the top and stays at the bottom |

The views take the same props for data, columns, search, filters and sorting. Keep that state in your
component and switching the view keeps it:

```tsx
const shared = {
  data: rows,
  columns,
  initialSorting: sorting,
  onSortingChange: setSorting,
  columnFilters,
  onColumnFiltersChange: setColumnFilters,
  globalFilter,
  onGlobalFilterChange: setGlobalFilter,
}

return view === 'cards'
  ? <DataGridCard {...shared} renderCard={(row) => <UserCard user={row.original} />} />
  : <DataGrid {...shared} />
```

The first demo in the [playground](https://loykin.github.io/gridkit/) switches one dataset between eight
views, including grouping, a tree, detail rows, row drag and infinite scroll.

In the list, card and chat views you render each item; the columns still define the fields that
sorting, filters and search use. For a layout none of these covers, `useGridKitView` and
`GridKitShell` connect your own component to the same data layer.

## Server data and live updates

With `queryMode="backend"`, sorting, column filters, search and pagination are sent to your API as one
query object, and filter options can be loaded from the server. A `DataStore` applies add, update and
remove transactions, for example from a WebSocket, and re-evaluates only the changed rows.

## Table capabilities

- Column filters: text, select, multi-select, number, date, date-time, or your own component
- Global search, multi-column sorting, client or server pagination
- Column resize, pinning to either side, drag reordering, show/hide
- Row selection, row action menus, inline cell editing, keyboard navigation
- Tree rows, grouping, master-detail panels, header groups
- CSV export of the rows and columns in their on-screen order, and saved preferences (localStorage or your backend)

## Styling

The colours, borders and spacing are `--gridkit-*` CSS variables. In a shadcn/ui app they read your
shadcn theme variables with no setup. For MUI, wrap the grid in `MuiGridKitProvider` from
`@loykin/gridkit/adapters/mui` and the controls render as MUI components. Each part of the grid (root,
header, row, cell and so on) also takes its own class name and inline style, and icons and UI text can
be replaced.

## AI components

Two components take generated input instead of a `data` array:
- `GridKitAutoTable` renders a table from JSON a model returns; a JSON Schema for the format is
  exported.
- `GridKitTable` takes a JSON query definition and an `executor` function that runs it, and infers the
  columns from the result.

`DataGridAgentChat` renders the event stream of an AI agent run: messages, tool calls, tool results and
status.

## Contents

- [Columns](#columns)
- [Table features](#table-features)
- [Layout and performance](#layout-and-performance)
- [Data](#data)
- [Views](#views)
- [Custom views](#custom-views)
- [AI-generated and query-driven tables](#ai-generated-and-query-driven-tables)
- [Theming and styling](#theming-and-styling)
- [Props reference](#props-reference)
- [Migration notes](#migration-notes)

## Columns

### Column Definition

Columns follow `@tanstack/react-table`'s `ColumnDef` with additional `meta` options:

```tsx
import type { DataGridColumnDef } from '@loykin/gridkit'

const columns: DataGridColumnDef<User>[] = [
  {
    accessorKey: 'name',
    header: 'Name',
    meta: {
      flex: 1,              // stretch proportionally to fill remaining width
      minWidth: 100,
      align: 'left',        // 'left' | 'center' | 'right'
      pin: 'start',         // 'start' | 'end'
      wrap: true,           // allow multi-line cell content (default: one line, ellipsis)
      filterType: 'text',   // 'text' | 'select' | 'multi-select' | 'number' | 'date' | 'date-range' | 'datetime' | 'datetime-range' | 'custom' | false
      filterParams: {
        width: 260,         // filter popover width for icon-mode filters
        placeholder: 'Search name…',
      },
    },
  },
  {
    id: 'actions',
    header: '',
    meta: {
      actions: (row) => [
        { label: 'Edit',   onClick: (row) => openEdit(row) },
        { label: 'Delete', onClick: (row) => deleteRow(row), variant: 'destructive' },
      ],
    },
  },
]
```

Cells stay on one line unless `meta.wrap` is set. Default-rendered values truncate with an ellipsis.
A custom `cell` renderer is clipped at the cell edge; wrap its text in `CellText` to get the same
ellipsis:

```tsx
import { CellText } from '@loykin/gridkit'

{ id: 'user', header: 'User', cell: ({ row }) => (
  <>
    <Avatar src={row.original.avatar} />
    <CellText title={row.original.name}>{row.original.name}</CellText>
  </>
) }
```

Grouped headers use TanStack's nested `columns` shape:

```tsx
const columns: DataGridColumnDef<User>[] = [
  {
    id: 'identity',
    header: 'Identity',
    columns: [
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'email', header: 'Email' },
    ],
  },
  {
    id: 'activity',
    header: 'Activity',
    columns: [
      { accessorKey: 'status', header: 'Status' },
      { accessorKey: 'lastSeen', header: 'Last Seen' },
    ],
  },
]
```

#### Header Group Layout

`headerGroupLayout` controls how ungrouped leaf columns are rendered alongside group headers.

| Value | Behaviour |
|---|---|
| `'padded'` (default) | Ungrouped leaf columns show a blank placeholder cell in the group row. Layout is uniform; all header rows are the same height |
| `'span'` | Ungrouped leaf columns stretch to fill the full header height. No placeholder is rendered |

```tsx
// padded (default) — blank cell above "ID", full height group headers
<DataGrid columns={columns} />

// span — "ID" occupies both rows, no blank placeholder
<DataGrid columns={columns} headerGroupLayout="span" />
```

Group header resize is intentionally disabled. Group header width is always the sum of its leaf columns. Only leaf column resize handles are shown.

#### Column `meta` Reference

| Field | Type | Description |
|---|---|---|
| `flex` | `number` | Flex ratio; distributes remaining container width proportionally. Resizing a column changes no other column: a wider one makes the table scroll horizontally, a narrower one leaves space at the end |
| `width` | `number` | Fixed preferred column width in px |
| `autoSize` | `boolean` | Grow the column to fit its rendered content, as `columnSizingMode="auto"` does for every column. Ignored on flex columns |
| `minWidth` | `number` | Minimum column width in px, also when the user resizes. Same as TanStack `minSize` |
| `maxWidth` | `number` | Maximum column width in px, also when the user resizes. Same as TanStack `maxSize` |
| `align` | `'left' \| 'center' \| 'right'` | Body cell alignment and default leaf header alignment |
| `headerAlign` | `'left' \| 'center' \| 'right'` | Override leaf header label and sort icon alignment; defaults to `align`. Filter, pin, and menu buttons keep their existing positions. |
| `pin` | `'left' \| 'right'` | Pin column at definition level |
| `wrap` | `boolean` | Allow multi-line content; row height adjusts automatically |
| `cellOverflow` | `'visible' \| 'hidden'` | Override cell overflow per column. Default is `clip`. Use `'visible'` for Badge, Avatar, or Chip components with border-radius or box-shadow. Content paints over neighbouring cells and rows. Pinned columns cover it. Visible content stops at the horizontal table edge and adds no extra scrolling. Use a portal for dropdowns that must escape the table viewport |
| `filterType` | `'text' \| 'select' \| 'multi-select' \| 'number' \| 'date' \| 'date-range' \| 'datetime' \| 'datetime-range' \| 'custom' \| false` | Filter input type for this column |
| `filterParams.width` | `number` | Filter popover width in px for icon-mode filter popovers and row-mode multi-select popups. Does not resize the column menu popover |
| `filterParams.maxOptionsHeight` | `number` | Multi-select option list max height in px. Defaults to `192` |
| `filterParams.placeholder` | `string` | Text filter placeholder. Defaults to `Filter…` |
| `backend.field` | `string` | Backend field name sent to `DataStoreBackend` params. Defaults to the column id |
| `backend.filterType` | `'text' \| 'multi-select' \| 'range' \| false` | Override `filterType` for backend mode only |
| `backend.sortable` | `boolean` | Whether this column is sortable in backend mode |
| `editCell` | `(props: EditCellProps<T, V>) => ReactNode` | Inline cell editor triggered by double-click. Must call `props.onCommit(value)` or `props.onCancel()`. Requires `onCellValueChange` on the DataGrid |
| `actions` | `(row: T) => Action[]` | Row action menu items |

To center a numeric column's header while keeping its values right-aligned:

```tsx
{ accessorKey: 'amount', header: 'Amount', meta: { align: 'right', headerAlign: 'center' } }
```

`headerAlign` applies to leaf headers. Centering uses the content area remaining after header buttons. Group headers and filter rows are unchanged. This option is part of `DataGridColumnDef.meta`; it is not exposed by the JSON `GridKitTableColumn` payload.

## Table features

### Pagination

Pagination is opt-in. The `pagination` prop activates TanStack Table's pagination logic; the UI is injected separately so you can place it anywhere.

#### Pagination Components

| Component | Description | Best placement |
|---|---|---|
| `DataGridPaginationBar` | Full bar: rows-per-page dropdown + page info + nav buttons. With `totalCount` the info is `21-40 of 95`, or `0 of 95` on a page with no rows | `footer` |
| `DataGridPaginationCompact` | Minimal: `< X / Y >` nav only | `headerRight` (toolbar) |
| `DataGridPaginationPages` | Numbered pages: `<< < 1 2 [3] … 20 > >>` | `footer` |

#### Placement Options

Below the grid, in `footer`:

```tsx
import { DataGrid, DataGridPaginationBar } from '@loykin/gridkit'

<DataGrid
  data={rows}
  columns={columns}
  pagination={{ pageSize: 20 }}
  footer={(table) => (
    <DataGridPaginationBar table={table} className="grid-footer-pagination" pageSizes={[10, 20, 50]} />
  )}
/>
```

Footer pagination controls do not add spacing by default. Add the vertical gap at
the placement site with `className` so toolbar, footer, and external placements
can each own their layout.

```css
.grid-footer-pagination {
  padding-top: 8px;
}
```

In the toolbar:

```tsx
import { DataGrid, DataGridPaginationCompact } from '@loykin/gridkit'

<DataGrid
  data={rows}
  columns={columns}
  pagination={{ pageSize: 20 }}
  headerRight={(table) => <DataGridPaginationCompact table={table} />}
/>
```

Numbered pages:

```tsx
import { DataGrid, DataGridPaginationPages } from '@loykin/gridkit'

<DataGrid
  data={rows}
  columns={columns}
  pagination={{ pageSize: 10 }}
  footer={(table) => <DataGridPaginationPages table={table} className="grid-footer-pagination" siblingCount={2} />}
/>
```

Outside the DataGrid:

```tsx
import { DataGrid, DataGridPaginationBar } from '@loykin/gridkit'

const [table, setTable] = useState(null)

// Render anywhere — above, below, in a sidebar, etc.
{table && <DataGridPaginationBar table={table} />}

<DataGrid
  data={rows}
  columns={columns}
  pagination={{ pageSize: 20 }}
  onTableReady={(t) => setTable(t)}
/>
```

#### Server-Side Pagination

Use `initialPageIndex` when GridKit owns the current page after mount. Use
`pageIndex` when your app owns the current page, such as URL-synced pagination
or resetting to page 0 after a parent resource changes.

```tsx
const [pageIndex, setPageIndex] = useState(0)

<DataGrid
  data={pageRows}           // current page data only
  columns={columns}
  pagination={{
    pageIndex,
    pageSize: 20,
    pageCount: Math.ceil(totalCount / 20),   // tells TanStack total pages
    onPageChange: (pageIndex, pageSize) => {  // fetch on every page change
      setPageIndex(pageIndex)
      fetchPage(pageIndex, pageSize)
    },
  }}
  footer={(table) => (
    <DataGridPaginationBar table={table} className="grid-footer-pagination" totalCount={totalCount} />
  )}
/>
```

#### `DataGridPaginationConfig`

| Field | Type | Default | Description |
|---|---|---|---|
| `pageSize` | `number` | `20` | Initial page size |
| `pageIndex` | `number` | — | Controlled current page index (0-based) |
| `initialPageIndex` | `number` | `0` | Initial page index (0-based) |
| `pageCount` | `number` | — | Total page count for server-side (manual) pagination |
| `onPageChange` | `(pageIndex, pageSize) => void` | — | Called on every page or size change |

### Toolbar Components

```tsx
import {
  GlobalSearch,
  SelectFilter,
  MultiSelectFilter,
  ColumnVisibilityDropdown,
} from '@loykin/gridkit'

<DataGrid
  headerLeft={(table) => (
    <>
      <GlobalSearch table={table} placeholder="Search…" />
      <SelectFilter table={table} columnId="status" label="Status" />
      <MultiSelectFilter table={table} columnId="department" label="Dept" />
    </>
  )}
  headerRight={(table) => <ColumnVisibilityDropdown table={table} />}
  ...
/>
```

### `CheckboxConfig<T>`

```ts
interface CheckboxConfig<T> {
  getRowId: (row: T) => string
  selectedIds: Set<string>
  onSelectAll: (rows: Row<T>[], checked: boolean) => void
  onSelectOne: (rowId: string, checked: boolean) => void
}
```

### Column Sizing Persistence

`onColumnSizingChange` and `statePersistence` carry only the widths the user set. Flex and auto
widths are computed again on load, so those columns follow a container of another width.
Resetting a column (`column.resetSize()`, `table.resetColumnSizing()`) drops its saved width.

```tsx
// localStorage
const [sizing, setSizing] = useLocalStorageState('my-table-sizing', { defaultValue: {} })

<DataGrid
  columnSizing={sizing}
  onColumnSizingChange={setSizing}
  ...
/>
```

### Row Expansion (Tree)

```tsx
import { TreeCell } from '@loykin/gridkit'

const columns = [
  {
    accessorKey: 'name',
    header: 'Name',
    cell: ({ row, getValue }) => (
      <TreeCell row={row}>{getValue<string>()}</TreeCell>
    ),
  },
]

<DataGrid
  data={treeData}
  columns={columns}
  enableExpanding
  getSubRows={(row) => row.children}
/>
```


### Row Grouping

Group rows by one or more column values. Grouped rows are collapsible and show the group value and sub-row count by default.

```tsx
<DataGrid
  data={data}
  columns={columns}
  enableGrouping
  grouping={['status']}
/>
```

Grouping state can be controlled externally:

```tsx
const [grouping, setGrouping] = useState<GroupingState>(['department'])

<DataGrid
  data={data}
  columns={columns}
  enableGrouping
  grouping={grouping}
  onGroupingChange={setGrouping}
/>
```

Use `renderGroupRow` to customize the group header:

```tsx
<DataGrid
  data={data}
  columns={columns}
  enableGrouping
  grouping={['status']}
  renderGroupRow={(row) => (
    <span>{String(row.groupingValue)} — {row.subRows.length} items</span>
  )}
/>
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `enableGrouping` | `boolean` | `false` | Enable row grouping |
| `grouping` | `GroupingState` | — | Controlled array of column IDs to group by |
| `onGroupingChange` | `(grouping: GroupingState) => void` | — | Called when grouping changes |
| `renderGroupRow` | `(row: Row<T>) => ReactNode` | — | Custom group header renderer |

Group rows take their minimum height from `rowHeight`, like data rows, and grow with taller content.
Use the `groupRow` slot to style them separately:

```tsx
<DataGrid
  data={data}
  columns={columns}
  enableGrouping
  grouping={['status']}
  rowHeight={44}
  styles={{ groupRow: { minHeight: 32 } }}
/>
```

> `GroupingState` is `string[]` from `@tanstack/react-table`.

### Icon Overrides

Replace any built-in icon slot. All icons accept any React node.

```tsx
import { ChevronUp, ChevronDown, Filter } from 'lucide-react'

<DataGrid
  icons={{
    sortAsc:  <ChevronUp size={12} />,
    sortDesc: <ChevronDown size={12} />,
    filter:   <Filter size={13} />,
  }}
  ...
/>
```

| Slot | Default icon | Used in |
|---|---|---|
| `sortAsc` | ArrowUp | Sorted ascending header |
| `sortDesc` | ArrowDown | Sorted descending header |
| `sortNone` | ArrowUpDown | Sortable but unsorted header |
| `filter` | Filter | Header filter icon button |
| `filterRange` | SlidersHorizontal | Number range filter button |
| `clearFilter` | X | Clear filter / search button |
| `rowActions` | MoreHorizontal | Row actions trigger (⋯) |
| `columnVisibility` | Columns3 | Column visibility dropdown button |
| `loading` | Loader2 | Loading spinner |
| `pageFirst` | ChevronsLeft | Go to first page |
| `pagePrev` | ChevronLeft | Go to previous page |
| `pageNext` | ChevronRight | Go to next page |
| `pageLast` | ChevronsRight | Go to last page |
| `search` | Search | Global search input prefix |
| `treeExpand` | ChevronRight | Tree row expand |
| `treeCollapse` | ChevronDown | Tree row collapse |
| `dragHandle` | GripVertical | Row drag handle |


### Escape Hatch (`tableOptions`)

```tsx
<DataGrid
  tableOptions={{
    meta: { myData: 'value' },
    autoResetPageIndex: false,
    autoResetColumnFilters: false,
    defaultColumn: { size: 150 },
  }}
  ...
/>
```

Excluded from `tableOptions` (managed internally): `data`, `columns`, `state`, `getRowId`, all `on*Change` handlers, all row model getters, `manualSorting`, `manualPagination`, `manualFiltering`. The manual-mode flags are set automatically when `queryMode="backend"`.

## Layout and performance

### Performance

Keep `data` and `columns` references stable when the values are derived during render. TanStack Table recalculates row models when these references change, and sorting/filtering operate over the full row set even when the DOM is virtualized.

```tsx
const columns = useMemo<DataGridColumnDef<User>[]>(
  () => [
    { accessorKey: 'name' },
    { accessorKey: 'status', meta: { filterType: 'select' } },
  ],
  [],
)

const data = useMemo(() => rowsFromQuery ?? [], [rowsFromQuery])
```

For large table views, set a fixed `tableHeight` so virtualization can keep DOM work bounded to the visible rows plus overscan. `DataGridList` and `DataGridCard` virtualize with `enableVirtualization`, with a fixed `containerHeight` or `tableHeight`, a `maxTableHeight`, `fillContainer`, or `fillParent`. `DataGridChat` is not virtualized, because loading older items at the top and sticking to the bottom need stricter scroll handling.

Use `fillContainer` when a grid should fit inside an existing app panel without forcing short data to stretch. Use `fillParent` when the grid should always fill a parent-owned height. Both props work across all view variants (`DataGrid`, `DataGridCard`, `DataGridList`, `DataGridChat`).

#### Current Limits

- `DataGridCard` virtualization is opt-in (`enableVirtualization`). For large collections without a fixed height, add app-level paging or infinite loading instead.
- Inline editing is basic cell editing: double-click enters `meta.editCell`, and the editor must call `onCommit` or `onCancel`. Validation, row edit mode, async save states, undo/redo and copy/paste are not built in.
- Accessibility is partial. Table roles, `aria-sort`, popover semantics and arrow-key cell navigation are present; screen-reader workflows are not tested.
- Table rows are virtualized whenever the height is bounded (`tableHeight`, `fillContainer` or `fillParent`). Actual performance depends on cell render cost, filter and sort cost, and whether `data` and `columns` keep stable references.

### Fill Container Layout

Use `fillContainer` when the grid lives inside a fixed-height tab, drawer, split pane, or dashboard panel.

```tsx
import { DataGrid, DataGridPaginationBar } from '@loykin/gridkit'

export function UsersPanel() {
  return (
    <div style={{ height: 520, minHeight: 0 }}>
      <DataGrid
        fillContainer
        data={rows}
        columns={columns}
        pagination={{ pageSize: 50 }}
        footer={(table) => <DataGridPaginationBar table={table} className="grid-footer-pagination" />}
      />
    </div>
  )
}
```

Behavior:

- Short data uses natural table height, so the footer sits directly below the table.
- Overflowing data scrolls only inside the body area.
- The footer remains visible at the bottom of the parent panel.
- GridKit measures toolbar, header, footer, gaps, and parent resize internally; callers should not query internal GridKit class names to calculate `maxTableHeight`.

Parent requirements:

- A fixed height, `height: 100%` chain, or flex layout that gives the parent a real height.
- In flex layouts, make sure the parent chain can shrink with `min-height: 0`.
- Do not add `overflow: auto` to the GridKit frame or container elements; the scroll owner is the internal body element.

`fillContainer` works across all view variants. For `DataGridCard` and `DataGridList`, it also enables `enableVirtualization` without requiring an explicit `containerHeight`.

If you want a hard fixed table body regardless of content length, use `tableHeight`. If you want content to grow until a known cap, use `maxTableHeight`. If the cap depends on the surrounding app panel, use `fillContainer`.


### Fill Parent Layout

Use `fillParent` when the parent layout already owns height and the grid should occupy that whole region.

```tsx
import { DataGrid, DataGridPaginationBar } from '@loykin/gridkit'

export function MetricsTab() {
  return (
    <div className="h-full min-h-0 overflow-hidden">
      <DataGrid
        fillParent
        data={rows}
        columns={columns}
        pagination={{ pageSize: 100 }}
        footer={(table) => <DataGridPaginationBar table={table} className="grid-footer-pagination" />}
      />
    </div>
  )
}
```

Behavior:

- The shell and scroll container participate in a full-height flex chain.
- Short data still fills the parent region, so the footer remains at the parent bottom.
- Overflowing data scrolls only inside the scroll area.
- For `DataGrid`, large row sets use row virtualization automatically. For `DataGridCard` and `DataGridList`, set `enableVirtualization` to activate it.

`fillContainer` and `fillParent` solve different layout problems:

| Prop | Use when | Short data | Overflowing data |
|---|---|---|---|
| `fillContainer` | Parent height is a cap, but content should stay natural when short | Footer sits directly below the table | Body scrolls, footer remains visible |
| `fillParent` | Parent height is the layout contract and the grid should fill it | Footer stays at parent bottom | Body scrolls, footer stays at parent bottom |

Parent requirements:

- The direct parent must have a real height, or be inside a valid `height: 100%` / flex chain.
- In flex layouts, the parent chain should allow shrinking with `min-height: 0`.
- Do not use `fillParent` as an alias for `tableHeight="100%"`; use the prop so GridKit can set the internal flex and virtualization behavior correctly.

`fillParent` works across all view variants. For `DataGridCard` and `DataGridList`, it also enables `enableVirtualization` without requiring an explicit `containerHeight`.

If `tableHeight` and `fillParent` are both provided, `tableHeight` remains the explicit body height. Prefer using only one layout mode.

## Data

### Backend Query Mode

Use `queryMode="backend"` when the grid should hold only the current backend result window while sorting, filtering, global search, and pagination are translated into backend-neutral query params.

GridKit owns the grid lifecycle and query state. Your backend owns data semantics: REST params, SQL, IndexedDB queries, cache policy, polling, schema setup, and domain-specific filter behavior.

```tsx
import {
  DataGrid,
  DataGridPaginationBar,
  GlobalSearch,
  useDataStore,
  useDataStoreQueryState,
} from '@loykin/gridkit'
import type { DataStoreBackend, QueryParams } from '@loykin/gridkit'

interface AuditEvent {
  id: string
  user: string
  action: string
  status: string
}

const backend: DataStoreBackend<AuditEvent> = {
  capabilities: {
    filtering: true,
    sorting: true,
    pagination: true,
    globalSearch: true,
    facets: true,
  },
  async query(params: QueryParams) {
    // Translate params.filters / params.globalFilter / params.sort
    // / params.limit / params.offset into REST, SQL, IndexedDB, etc.
    return fetchAuditEvents(params)
  },
  async getFacets(params) {
    // Optional: values for select and multi-select filter UIs.
    return fetchAuditFacetValues(params)
  },
}

const columns = [
  { accessorKey: 'user', meta: { filterType: 'text', backend: { field: 'user_name' } } },
  { accessorKey: 'action', meta: { filterType: 'multi-select' } },
  { accessorKey: 'status', meta: { filterType: 'select' } },
]

export function AuditGrid() {
  const store = useDataStore<AuditEvent>({
    getRowId: (row) => row.id,
    backend,
  })
  const queryState = useDataStoreQueryState(store)

  return (
    <DataGrid
      dataStore={store}
      queryMode="backend"
      columns={columns}
      enableColumnFilters
      filterDisplay="icon"
      enableMultiSort
      isLoading={queryState.isHydrating || queryState.isQuerying}
      error={queryState.error}
      headerLeft={(table) => <GlobalSearch table={table} />}
      pagination={{ pageSize: 100 }}
      footer={(table) => (
        <DataGridPaginationBar table={table} className="grid-footer-pagination" totalCount={queryState.total} />
      )}
    />
  )
}
```

#### Query Contract

```ts
type FilterOperator =
  | 'eq' | 'neq'
  | 'in' | 'notIn'
  | 'like' | 'startsWith' | 'endsWith'
  | 'empty' | 'notEmpty'
  | 'range'
  | 'gt' | 'gte' | 'lt' | 'lte'

interface FilterExpr {
  field: string
  op: FilterOperator
  value?: unknown
}

interface SortExpr {
  field: string
  desc?: boolean
}

interface QueryParams {
  filters?: FilterExpr[]
  globalFilter?: string
  sort?: SortExpr[]
  limit?: number
  offset?: number
}
```

`field` is `column.meta.backend.field` when provided, otherwise the column id. GridKit does not generate SQL, know schemas, escape database paths, poll APIs, or choose fallback/cache policy.

When query criteria change, backend mode resets pagination to page 0 before querying. With controlled `pagination.pageIndex`, GridKit calls `onPageChange(0, pageSize)` and waits for the caller to pass the updated `pageIndex`.

`queryMode="backend"` sets `manualSorting`, `manualFiltering` and `manualPagination` to `true`, so no rows are processed on the client.

#### Facets

`getFacets` is optional. When present, `select` and `multi-select` filter options are loaded from the backend instead of scanning the current page.

```ts
interface FacetParams {
  field: string
  filters?: FilterExpr[]
  globalFilter?: string
  limit?: number
}

interface FacetResult {
  values: string[]
  truncated?: boolean
  hasEmpty?: boolean
}
```

Facet requests exclude the current column's own filter but include the other active filters and global search.

When `hasEmpty` is `true`, the multi-select filter UI automatically prepends an `(empty)` option so users can filter for null or blank values without custom UI.

##### Facet Cache

To avoid redundant `getFacets` calls when only one column's filter changes, enable the built-in cache:

```ts
const store = useDataStore<Row>({
  getRowId: (r) => r.id,
  backend,
  facetCache: {
    strategy: 'by-other-filters', // invalidate only when other column filters change
    maxEntries: 100,              // LRU eviction limit (default: 100)
  },
})
```

Set `facetCache: true` for the same behaviour with default options.

#### Transactions

`applyTransaction()` is the synchronous local path for realtime updates. If `persist: true` is set, GridKit fires `backend.applyTransaction()` without awaiting it.

`applyTransactionAsync()` is persistence-first. When `persist: true`, it awaits `backend.applyTransaction()` before updating the in-memory store; if the backend write fails, local rows are not changed.

```ts
const result = await store.applyTransactionAsync({
  update: [{ id: row.id, data: { status: 'done' } }],
  persist: true,
})

if (!result.ok) {
  reportError(result.error)
}
```

#### Capabilities

`backend.capabilities` is optional. In development, GridKit warns when `queryMode="backend"` uses a feature the backend declares unsupported.

```ts
const backend: DataStoreBackend<Row> = {
  capabilities: {
    filtering: true,
    sorting: false,
    pagination: true,
  },
  query,
}
```

### Server-Side Sorting & Filtering

This is the lower-level manual alternative to `queryMode="backend"`. Use it when the application wants to own all query orchestration and pass only the current page rows into `data`.

```tsx
import { DataGrid, DataGridPaginationBar } from '@loykin/gridkit'
import type { ColumnFiltersState, SortingState } from '@tanstack/react-table'

export function ServerGrid() {
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [pageRows, setPageRows] = useState([])
  const [totalCount, setTotalCount] = useState(0)

  const PAGE_SIZE = 20

  async function load(pageIndex: number, pageSize: number) {
    const { rows, total } = await fetchItems({ sorting, columnFilters, pageIndex, pageSize })
    setPageRows(rows)
    setTotalCount(total)
  }

  return (
    <DataGrid
      data={pageRows}
      columns={columns}
      isLoading={isLoading}
      manualSorting
      onSortingChange={setSorting}
      manualFiltering
      enableColumnFilters
      columnFilters={columnFilters}
      onColumnFiltersChange={setColumnFilters}
      pagination={{
        pageSize: PAGE_SIZE,
        pageCount: Math.ceil(totalCount / PAGE_SIZE),
        onPageChange: (pageIndex, pageSize) => load(pageIndex, pageSize),
      }}
      footer={(table) => (
        <DataGridPaginationBar table={table} className="grid-footer-pagination" totalCount={totalCount} />
      )}
      tableHeight={500}
    />
  )
}
```

### DataStore (Real-Time Updates)

For frequent updates (WebSocket, polling). Only changed rows are re-evaluated:

```tsx
import { useDataStore, DataGrid } from '@loykin/gridkit'

export function LiveTable() {
  const store = useDataStore<Order>({ getRowId: (o) => o.id })

  useEffect(() => {
    ws.on('order', (order) => {
      store.applyTransaction({ update: [{ id: order.id, data: order }] })
    })
  }, [])

  return <DataGrid dataStore={store} columns={columns} tableHeight={500} />
}
```

#### `refetch()`

Re-runs the last query with the same parameters, for polling or for a refresh after the data changed elsewhere:

```ts
// Refresh every 30 seconds
useEffect(() => {
  const id = setInterval(() => store.refetch(), 30_000)
  return () => clearInterval(id)
}, [store])
```

#### Deferred first query (`ready`)

When the underlying data source is not yet available on mount (e.g. a SQLite cache still loading), pass `ready: false` to delay the first query until the source is ready:

```ts
const store = useDataStore<Row>({
  getRowId: (r) => r.id,
  backend,
  ready: false, // first query is queued, not fired
})

// Later, once the data source is ready:
store.setReady(true) // flushes the pending query immediately
```

`store.isReady()` returns the current ready state synchronously.

#### `transformRow`

Post-process each row after it enters the store. Receives the previous row with the same id so unchanged derived values can be returned by reference, avoiding unnecessary re-renders:

```ts
const store = useDataStore<Row>({
  getRowId: (r) => r.id,
  backend,
  transformRow: (row, prev) => {
    // Skip re-parsing when the row hasn't changed
    if (prev && prev.rawJson === row.rawJson) return prev
    return { ...row, parsed: JSON.parse(row.rawJson) }
  },
})
```

## Views

Every view shares the same column definitions, sorting, filtering, search and data layer ([Data](#data)). For a layout none of them covers, see [Custom views](#custom-views).

Virtual tables, lists and cards keep the end visible when you scroll all the way down
and measurements change the height of the same rows. A new array with the same
ordered row keys preserves this behaviour. Scroll up to keep reading at
your current position. Loading the next page leaves the new rows ahead of you.
If the height estimate is far below the real height, one fast scroll can stop short of the end;
set `estimateRowHeight` or `estimateCardHeight` close to the real height.
Supply a stable `getRowId` when rows can change order. Lists also use `itemKey`
for measurements when supplied.

### DataGridInfinity (Infinite Scroll)

With a bounded height, the table uses `estimateRowHeight` for unseen rows. As you scroll,
it measures mounted rows and lays them out together. An estimate close to the
typical row height reduces adjustments to the scrollbar as new rows come into view.

```tsx
import { DataGridInfinity } from '@loykin/gridkit'

export function MyInfiniteTable() {
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery(...)

  return (
    <DataGridInfinity
      data={data}
      columns={columns}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      fetchNextPage={fetchNextPage}
      tableHeight={500}
    />
  )
}
```

### DataGridDrag (Row Reorder)

```tsx
import { DataGridDrag, DragHandleCell } from '@loykin/gridkit'

const columns = [
  {
    id: 'drag',
    size: 36,
    enableResizing: false,
    cell: () => <DragHandleCell />,
  },
  { accessorKey: 'name', header: 'Name' },
]

export function MyDraggableTable() {
  const [rows, setRows] = useState(data)

  return (
    <DataGridDrag
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      onRowReorder={setRows}
    />
  )
}
```

> Place `DragHandleCell` in the `cell` of whichever column should act as the grab handle.

With a bounded height (`tableHeight`, `fillContainer` or `fillParent`) the rows are virtualized, and
holding a row near the top or bottom edge scrolls the table.

### DataGridList (Custom Row/List View)

Renders rows with your own item component instead of table markup. Columns still define the row schema for sorting, filtering, and global search; they do not have to be visible.

```tsx
import { DataGridList, GlobalSearch, SelectFilter } from '@loykin/gridkit'

const columns = [
  { accessorKey: 'name' },
  { accessorKey: 'department', meta: { filterType: 'select' } },
  { accessorKey: 'status', meta: { filterType: 'select' } },
]

export function EmployeeList() {
  return (
    <DataGridList
      data={employees}
      columns={columns}
      containerHeight={560}
      itemGap={8}
      itemPadding={12}
      headerLeft={(table) => (
        <SelectFilter table={table} columnId="department" label="Department" />
      )}
      headerRight={(table) => <GlobalSearch table={table} placeholder="Search…" />}
      renderItem={(row) => (
        <div className="rounded border p-3">
          <strong>{row.original.name}</strong>
          <span>{row.original.status}</span>
        </div>
      )}
    />
  )
}
```

#### With infinite scroll

```tsx
<DataGridList
  data={data}
  columns={columns}
  renderItem={(row) => <InboxRow item={row.original} />}
  containerHeight={600}
  enableVirtualization
  estimateRowHeight={56}
  hasNextPage={hasNextPage}
  isFetchingNextPage={isFetchingNextPage}
  fetchNextPage={fetchNextPage}
/>
```

#### `DataGridList`-only Props

List views use the shared row/data/filtering props, but omit table-only options such as column resizing, pinning, headers, and table width modes.

| Prop | Type | Default | Description |
|---|---|---|---|
| `renderItem` | `(row: Row<T>) => ReactNode` | — | **Required.** Render function for each list item |
| `itemKey` | `(row: Row<T>) => string` | `row.id` | Override the React key for each item |
| `itemGap` | `number` | `0` | Gap in px between list items |
| `itemPadding` | `number` | `0` | Padding in px around the list body |
| `containerHeight` | `string \| number \| 'auto'` | `'auto'` | Preferred list container height |
| `tableHeight` | `string \| number \| 'auto'` | `'auto'` | Compatibility alias for `containerHeight` |
| `enableVirtualization` | `boolean` | `false` | Render the visible window plus overscan with a fixed height, `maxTableHeight`, `fillContainer`, or `fillParent` |
| `estimateRowHeight` | `number` | `48` | Estimated item height in px for virtualization |
| `overscan` | `number` | `10` | Items rendered outside the visible window when virtualized |
| `headerLeft` | `ReactNode \| (table: Table<T>) => ReactNode` | — | Toolbar content on the left. Function form receives the table instance |
| `headerRight` | `ReactNode \| (table: Table<T>) => ReactNode` | — | Toolbar content on the right. Function form receives the table instance |
| `footer` | `ReactNode` | — | Static content below the list |
| `hasNextPage` | `boolean` | — | Whether more pages exist |
| `isFetchingNextPage` | `boolean` | — | Show loading indicator at the bottom |
| `fetchNextPage` | `() => void` | — | Called when the sentinel enters the viewport |
| `rootMargin` | `string` | `'100px'` | IntersectionObserver `rootMargin` for early trigger |
| `classNames` | `DataGridListClassNames` | — | Slot-based class injection (`root`, `frame`, `item`, `footer`, …) |
| `styles` | `DataGridListStyles` | — | Slot-based inline styles; same keys as `classNames` |

#### List CSS variables

| Variable | Default | Description |
|---|---|---|
| `--gridkit-list-gap` | `0px` | Gap between list items |
| `--gridkit-list-padding` | `0px` | Padding around the list body |

### DataGridCard (Card / Gallery View)

Renders rows as a responsive card grid. Filtering, sorting, global search and infinite scroll work as in `DataGridInfinity`.

#### Basic usage

```tsx
import { DataGridCard, GlobalSearch } from '@loykin/gridkit'

const columns = [
  { accessorKey: 'name' },
  { accessorKey: 'category', meta: { filterType: 'select' } },
  { accessorKey: 'price' },
]

export function ProductGrid() {
  return (
    <DataGridCard
      data={products}
      columns={columns}
      minCardWidth={240}
      minColumns={2}
      enableSorting
      headerRight={(table) => <GlobalSearch table={table} placeholder="Search…" />}
      renderCard={(row) => (
        <div className="rounded-lg border p-4">
          <h3 className="font-semibold">{row.original.name}</h3>
          <p className="text-sm text-muted-foreground">{row.original.category}</p>
          <p className="mt-2 font-medium">${row.original.price}</p>
        </div>
      )}
    />
  )
}
```

#### With infinite scroll

```tsx
<DataGridCard
  data={data}
  columns={columns}
  renderCard={(row) => <ProductCard product={row.original} />}
  minCardWidth={240}
  minColumns={2}
  hasNextPage={hasNextPage}
  isFetchingNextPage={isFetchingNextPage}
  fetchNextPage={fetchNextPage}
/>
```

#### Layout modes

| Props | CSS generated | Behaviour |
|---|---|---|
| `minCardWidth={240}` | `repeat(auto-fill, minmax(240px, 1fr))` | Responsive; 1 col on mobile, 4+ on desktop |
| `minCardWidth={240} minColumns={2}` | `repeat(auto-fill, minmax(min(240px, 50%), 1fr))` | Responsive, but never fewer than 2 columns |
| `cardColumns={4}` | `repeat(4, 1fr)` | Always exactly 4 columns |

#### `DataGridCard`-only Props

All [shared props](#shared-props-datagrid-datagridinfinity-datagriddrag-datagridcard) apply. Additional props:

| Prop | Type | Default | Description |
|---|---|---|---|
| `renderCard` | `(row: Row<T>) => ReactNode` | — | **Required.** Render function for each card |
| `minCardWidth` | `number` | `240` | Minimum card width in px; column count adjusts automatically |
| `minColumns` | `number` | `1` | The grid never collapses below this number of columns |
| `cardColumns` | `number` | — | Fixed column count; overrides `minCardWidth` and `minColumns` |
| `enableVirtualization` | `boolean` | `false` | Render visible card bands plus overscan. Requires a fixed `containerHeight` or `tableHeight`, a `maxTableHeight`, `fillContainer`, or `fillParent` |
| `estimateCardHeight` | `number` | `200` | Estimated height in px of an unmeasured band, including spacing. Measured bands can be shorter or taller |
| `overscan` | `number` | `3` | Card row bands to render outside the visible window when virtualized |
| `hasNextPage` | `boolean` | — | Whether more pages exist |
| `isFetchingNextPage` | `boolean` | — | Show loading indicator at the bottom |
| `fetchNextPage` | `() => void` | — | Called when the sentinel enters the viewport |
| `rootMargin` | `string` | `'100px'` | IntersectionObserver `rootMargin` for early trigger |
| `footer` | `ReactNode` | — | Static content below the card container |
| `classNames` | `DataGridCardClassNames` | — | Slot-based class injection (`root`, `frame`, `card`, `footer`, …) |
| `styles` | `DataGridCardStyles` | — | Slot-based inline styles; same keys as `classNames` |

Responsive virtual cards use the same CSS Grid tracks, padding and horizontal gap
as regular cards. Changing the height estimate updates unseen bands while retaining
measurements for existing keys.

For virtual cards, choose an estimate close to the tallest card in a typical row plus the gap.
As rows are measured, the scrollbar can change length. Use `styles.card.minHeight`
to set a minimum explicitly.

#### Card CSS variables

| Variable | Default | Description |
|---|---|---|
| `--gridkit-card-gap` | `16px` | Gap between cards in the grid and between virtual bands. No gap follows the last band |
| `--gridkit-card-padding` | `16px` | Padding around the grid |

### DataGridChat (Message Timeline View)

Renders row data as a message timeline. It supports loading older rows from the top, preserving scroll offset after prepends, and automatically staying at the bottom when the user is already near the latest message.

```tsx
import { DataGridChat } from '@loykin/gridkit'

const columns = [
  { accessorKey: 'author' },
  { accessorKey: 'body' },
  { accessorKey: 'createdAt' },
]

export function MessageTimeline() {
  return (
    <DataGridChat
      data={messages}
      columns={columns}
      getRowId={(message) => message.id}
      containerHeight={640}
      hasPreviousPage={hasPreviousPage}
      isFetchingPreviousPage={isFetchingPreviousPage}
      fetchPreviousPage={fetchPreviousPage}
      renderMessage={(row) => <MessageBubble message={row.original} />}
      renderTypingIndicator={() => <TypingIndicator />}
    />
  )
}
```

#### `DataGridChat`-only Props

Chat views use the shared row/data/filtering props, but omit table-only options such as column resizing, pinning, headers, table width modes, and checkbox selection.

| Prop | Type | Default | Description |
|---|---|---|---|
| `renderMessage` | `(row: Row<T>) => ReactNode` | — | **Required.** Render function for each message |
| `renderDaySeparator` | `(row, previousRow) => ReactNode` | — | Optional non-row separator before a message |
| `renderUnreadMarker` | `(row) => ReactNode` | — | Optional non-row marker before a message |
| `renderTypingIndicator` | `() => ReactNode` | — | Optional content after the latest message |
| `hasPreviousPage` | `boolean` | — | Whether older rows exist |
| `isFetchingPreviousPage` | `boolean` | — | Show loading indicator at the top |
| `fetchPreviousPage` | `() => void` | — | Called when the top sentinel enters the viewport |
| `rootMargin` | `string` | `'100px'` | IntersectionObserver `rootMargin` for early trigger |
| `stickToBottom` | `boolean` | `true` | Auto-scroll when the user is already near the bottom |
| `bottomThreshold` | `number` | `48` | Distance in px considered “at bottom” |
| `onAtBottomChange` | `(atBottom: boolean) => void` | — | Called when bottom state changes |
| `containerHeight` | `string \| number \| 'auto'` | `'auto'` | Preferred chat container height |
| `tableHeight` | `string \| number \| 'auto'` | `'auto'` | Compatibility alias for `containerHeight` |
| `footer` | `ReactNode` | — | Static content below the chat container |
| `classNames` | `DataGridChatClassNames` | — | Slot-based class injection (`root`, `frame`, `messageWrapper`, `loadPrevious`, …) |
| `styles` | `DataGridChatStyles` | — | Slot-based inline styles; same keys as `classNames` |

### DataGridAgentChat (Agent Event Stream)

Renders an LLM agent run as a scrollable event stream. Built on `DataGridChat`, it adds a typed event model (messages, tool calls, tool results, artifacts, status events), a render slot per event type, and an adapter that maps a provider's event format to it.

#### Basic usage

```tsx
import { DataGridAgentChat } from '@loykin/gridkit'
import type { AgentChatEvent } from '@loykin/gridkit'

const events: AgentChatEvent[] = [
  { id: '1', type: 'message', role: 'user', content: 'Show me the deployment status.' },
  { id: '2', type: 'tool_call', name: 'get_deployments', input: { env: 'prod' }, status: 'running' },
  { id: '3', type: 'tool_result', name: 'get_deployments', output: { healthy: 12, degraded: 1 } },
  { id: '4', type: 'message', role: 'assistant', content: '1 deployment is degraded.' },
]

export function AgentRunViewer() {
  return (
    <DataGridAgentChat
      events={events}
      containerHeight={560}
    />
  )
}
```

#### Adapter pattern

Use `input` + `adapter` when your runtime emits provider-specific events instead of GridKit's normalized format:

```tsx
import { DataGridAgentChat } from '@loykin/gridkit'
import type { AgentChatAdapter } from '@loykin/gridkit'

type VercelMessage = { id: string; role: string; content: string; toolInvocations?: unknown[] }

const vercelAdapter: AgentChatAdapter<VercelMessage[]> = (messages) =>
  messages.map((m) => ({ id: m.id, type: 'message', role: m.role as AgentChatRole, content: m.content }))

export function ChatUI() {
  const { messages } = useChat()

  return (
    <DataGridAgentChat
      input={messages}
      adapter={vercelAdapter}
      containerHeight={560}
      stickToBottom
    />
  )
}
```

#### Per-type render slots

Override rendering at any granularity without replacing the whole event renderer:

```tsx
<DataGridAgentChat
  events={events}
  renderMessageContent={(event) => <Markdown>{String(event.content)}</Markdown>}
  renderToolCall={(event) => <ToolCallCard name={event.name} input={event.input} status={event.status} />}
  renderArtifact={(event) => event.kind === 'chart' ? <Chart data={event.data} /> : null}
/>
```

#### `DataGridAgentChat`-only Props

Inherits all `DataGridChat` props except `data`, `columns`, `renderMessage`, and `getRowId`.

| Prop | Type | Description |
|---|---|---|
| `events` | `readonly TEvent[]` | Normalized agent events. Use when your runtime already emits GridKit events |
| `input` | `TInput` | Provider-specific input, converted via `adapter` |
| `adapter` | `AgentChatAdapter<TInput, TEvent>` | Converts provider events to GridKit's normalized event format. Accepts a function or `{ toEvents }` object |
| `columns` | `DataGridColumnDef<TEvent>[]` | Override search/filter columns. Defaults to type, role, status, name, and content fields |
| `getEventId` | `(event, index) => string` | Override row identity. Defaults to `event.id` |
| `renderEvent` | `(event, ctx) => ReactNode` | Full event renderer override; takes precedence over all per-type slots |
| `renderMessageContent` | `(event, ctx) => ReactNode` | Override message body rendering only |
| `renderToolCall` | `(event, ctx) => ReactNode` | Override tool call rendering |
| `renderToolResult` | `(event, ctx) => ReactNode` | Override tool result rendering |
| `renderArtifact` | `(event, ctx) => ReactNode` | Override artifact rendering |
| `renderStatus` | `(event, ctx) => ReactNode` | Override status event rendering |
| `renderEventActions` | `(event, ctx) => ReactNode` | Inject action buttons into any event |
| `classNames` | `DataGridAgentChatClassNames` | Slot-based class injection (`root`, `frame`, `event`, `message`, `toolCall`, `eventBody`, `code`, `actions`, …) |
| `styles` | `DataGridAgentChatStyles` | Slot-based inline styles; same keys as `classNames` |
| `getEventClassName` | `(event, ctx) => string` | Per-event class hook |
| `getEventStyle` | `(event, ctx) => CSSProperties` | Per-event inline style hook |

#### Agent chat CSS variables

| Variable | Default | Description |
|---|---|---|
| `--gridkit-agent-chat-font-size` | `14px` | Base font size for events |
| `--gridkit-agent-chat-event-gap` | `6px` | Gap between event sections within a bubble |
| `--gridkit-agent-chat-assistant-max-width` | `760px` | Max bubble width for assistant messages |
| `--gridkit-agent-chat-user-max-width` | `640px` | Max bubble width for user messages |
| `--gridkit-agent-chat-code-font-size` | `12px` | Font size for JSON/code preview blocks |
| `--gridkit-agent-chat-user-background` | — | User message bubble background |
| `--gridkit-agent-chat-user-border` | — | User message bubble border color |

## Custom views

GridKit separates the data pipeline from the rendered view. Use the public View SDK when the built-in table, card, list, chat, or agent-chat views get you 90% of the way there but the final layout needs to be yours.

### Public Contract

Use only these public pieces for custom views:

- `useGridKitView(options)` returns `{ table, rows, wrapperRef, containerRef, queryState }`.
- `GridKitShell` renders the shared toolbar, frame, scroll container, custom scrollbar, and footer slots. It is optional: a view can render `rows` in its own markup without it.
- `useGridKitRovingFocus({ rows })` gives custom Card/List/Chat-like views a small focus-state helper when they need keyboard-aware rendering.
- `useInfiniteScroll` is intentionally still internal for now. Custom views can use their own intersection observer until the helper contract is finalized.

`useDataGridBase` and internal view prop types are not public API. They can change without a major version bump.

### Minimal View

```tsx
import { GridKitShell, useGridKitView, type DataGridColumnDef } from '@loykin/gridkit'
import type { Row } from '@tanstack/react-table'

interface Task {
  id: string
  title: string
  status: 'Todo' | 'In Progress' | 'Done'
}

const columns: DataGridColumnDef<Task>[] = [
  { accessorKey: 'title' },
  { accessorKey: 'status', meta: { filterType: 'select' } },
]

function KanbanBoard({ rows }: { rows: Row<Task>[] }) {
  const statuses = ['Todo', 'In Progress', 'Done'] as const

  return (
    <div className="kanban-board">
      {statuses.map((status) => (
        <section key={status} className="kanban-column">
          <h3>{status}</h3>
          {rows
            .filter((row) => row.original.status === status)
            .map((row) => (
              <article key={row.id}>{row.original.title}</article>
            ))}
        </section>
      ))}
    </div>
  )
}

export function TaskKanban({ data }: { data: Task[] }) {
  const view = useGridKitView({
    data,
    columns,
    enableColumnFilters: true,
    columnSizingMode: 'fixed',
  })

  return (
    <GridKitShell
      wrapperRef={view.wrapperRef}
      containerRef={view.containerRef}
      table={view.table}
      tableHeight={420}
      frameView="card"
    >
      <KanbanBoard rows={view.rows} />
    </GridKitShell>
  )
}
```

### Notes

- `rows` are TanStack rows after GridKit sorting, filtering, search, grouping, pagination, and backend query state have been applied.
- `table` is the live TanStack table instance. Use it for toolbar slots, column state, pagination, and filter controls.
- `wrapperRef` belongs on `GridKitShell`; `containerRef` is assigned to the inner scroll frame.
- Keep view state local to your custom view. GridKit owns data/query/table state; your view owns layout-only state.

### Custom Focus State

Card, list, and chat layouts do not use table-cell keyboard navigation. If your custom view still needs to know which item is focused, use `useGridKitRovingFocus` with the rows from `useGridKitView`.

```tsx
const view = useGridKitView({ data, columns })
const focus = useGridKitRovingFocus({
  rows: view.rows,
  orientation: 'grid',
  columnCount: 3,
})

return (
  <GridKitShell wrapperRef={view.wrapperRef} containerRef={view.containerRef} table={view.table}>
    {view.rows.map((row, index) => (
      <article
        key={row.id}
        {...focus.getItemProps(index)}
        data-selected={focus.focusedRow?.id === row.id ? 'true' : undefined}
      >
        {row.original.title}
      </article>
    ))}
  </GridKitShell>
)
```

## AI-generated and query-driven tables

### GridKitAutoTable (AI-Generated Tables)

`GridKitAutoTable` renders a `GridKitTablePayload`, a small JSON format for LLM output, as a sortable DataGrid. The flow:

1. Add the format spec to your system prompt so the AI outputs `gridkit-table` JSON.
2. Parse the response and pass it to `<GridKitAutoTable payload={...} />`.
3. Sorting, filtering, and all other DataGrid props work as normal.

#### System Prompt

Add this to your LLM system prompt:

```
When returning tabular data, always use this exact JSON format:

{
  "type": "gridkit-table",
  "title": "<optional table title>",
  "columns": [
    {
      "key": "<property name used in rows>",
      "label": "<display header>",
      "type": "<text | number | date | boolean>",
      "align": "<left | center | right>"
    }
  ],
  "rows": [
    { "<key>": <value>, ... }
  ]
}

Rules:
- "type" must always be "gridkit-table"
- "key" values in columns must match the property names in rows
- Column "type" and "align" are optional; omit if not applicable
- Do not wrap the JSON in markdown code fences
```

#### Usage

```tsx
import { GridKitAutoTable } from '@loykin/gridkit'
import type { GridKitTablePayload } from '@loykin/gridkit'

// Example AI response (parsed from LLM output)
const payload: GridKitTablePayload = {
  type: 'gridkit-table',
  title: 'Q1 Sales Report',
  columns: [
    { key: 'rep',      label: 'Sales Rep' },
    { key: 'region',   label: 'Region' },
    { key: 'revenue',  label: 'Revenue',    type: 'number', align: 'right' },
    { key: 'closedAt', label: 'Last Close', type: 'date' },
    { key: 'active',   label: 'Active',     type: 'boolean', align: 'center' },
  ],
  rows: [
    { rep: 'Alice Kim', region: 'APAC', revenue: 1820000, closedAt: '2024-03-28', active: true },
    { rep: 'Bob Choi',  region: 'NA',   revenue: 2540000, closedAt: '2024-03-30', active: true },
  ],
}

export function AiResponseTable() {
  return (
    <GridKitAutoTable
      payload={payload}
      enableSorting
      tableHeight={400}
    />
  )
}
```

#### Column types

| `type` | Rendering |
|--------|-----------|
| `text` (default) | Raw string value |
| `number` | `toLocaleString()` formatted |
| `date` | `toLocaleDateString()` formatted |
| `boolean` | `Yes` / `No` |

#### `GridKitTablePayload`

```ts
interface GridKitTablePayload {
  type: 'gridkit-table'
  title?: string
  columns: GridKitTableColumn[]
  rows: Record<string, unknown>[]
}

interface GridKitTableColumn {
  key: string
  label: string
  type?: 'text' | 'number' | 'date' | 'boolean'
  align?: 'left' | 'center' | 'right'
}
```

It accepts the `DataGrid` props (sorting, filtering, height, `classNames` and so on) except `data` and `columns`, which come from the payload.

#### `GridKitTablePayloadSchema`

A JSON Schema object is exported next to the TypeScript types. Pass it as a tool or structured-output schema; it needs no Zod or other dependency.

```ts
import { GridKitTablePayloadSchema } from '@loykin/gridkit'

// Anthropic tool
const response = await client.messages.create({
  tools: [{
    name: 'return_table',
    description: 'Return tabular data as a gridkit-table',
    input_schema: GridKitTablePayloadSchema,
  }],
})

// OpenAI structured output
const response = await client.chat.completions.create({
  response_format: {
    type: 'json_schema',
    json_schema: { name: 'gridkit_table', schema: GridKitTablePayloadSchema },
  },
})

// Zod (v4) — if you want runtime validation on the consumer side
import { z } from 'zod'
const schema = z.fromJSONSchema(GridKitTablePayloadSchema)
const result = schema.safeParse(rawResponse)
```

#### Embedding in `DataGridAgentChat`

Pass `GridKitAutoTable` inside `renderMessage` to render AI-returned tables inline in a chat view:

```tsx
import { DataGridAgentChat, GridKitAutoTable } from '@loykin/gridkit'
import type { GridKitTablePayload } from '@loykin/gridkit'

<DataGridAgentChat
  adapter={adapter}
  renderMessage={(row) => {
    const msg = row.original
    if (msg.type === 'tool_result' && isGridKitTable(msg.output)) {
      return <GridKitAutoTable payload={msg.output as GridKitTablePayload} enableSorting />
    }
    return <div>{msg.content}</div>
  }}
/>
```


### GridKitTable (Query-Driven Tables)

`GridKitTable` is a panel component for page templates and AI or MCP-driven UIs, similar to a Grafana panel. It takes a `def` (a JSON block describing what to fetch) and an `executor` (your backend or MCP connector), then fetches, infers columns and renders.

It is meant for page templates stored as JSON (for example in a database): each block declares a `query`, and a shared `executor` does the fetching. The AI or MCP agent generates `def` blocks; your app registers one `executor` per data source.

#### Basic usage

```tsx
import { GridKitTable } from '@loykin/gridkit'
import type { GridKitTableDef, GridKitQueryExecutor } from '@loykin/gridkit'

// Define once at app level — like a Grafana data source
type MyQuery = { table: string; filter?: Record<string, unknown> }

const executor: GridKitQueryExecutor<MyQuery> = async (query) => {
  const res = await fetch('/api/query', {
    method: 'POST',
    body: JSON.stringify(query),
  })
  return res.json()  // raw rows[]
}

// def comes from a page template JSON or AI output
const def: GridKitTableDef<MyQuery> = {
  type: 'gridkit-table',
  title: 'Active Users',
  query: { table: 'users', filter: { active: true } },
}

export function TemplatePage() {
  return (
    <GridKitTable
      def={def}
      executor={executor}
      enableSorting
      tableHeight={400}
    />
  )
}
```

#### Injecting runtime params with `prepare`

Use `prepare` to transform the query before execution, e.g. to inject user-specific filters or pagination params from outside the stored template:

```tsx
import type { GridKitQueryPrepare } from '@loykin/gridkit'

const prepare: GridKitQueryPrepare<MyQuery> = (query, params) => ({
  ...query,
  filter: {
    ...query.filter,
    // inject current user id at runtime, not baked into the template
    tenant_id: currentUser.tenantId,
  },
})

<GridKitTable def={def} executor={executor} prepare={prepare} />
```

#### `GridKitTable` Props

All `DataGrid` props are supported except `data` and `columns`, which are derived from fetched rows via `inferTablePayload`. Additional props:

| Prop | Type | Description |
|---|---|---|
| `def` | `GridKitTableDef<TQuery>` | **Required.** JSON block definition; stored in page templates or generated by AI |
| `executor` | `GridKitQueryExecutor<TQuery>` | **Required.** `(query) => Promise<rows[]>`; your backend or MCP connector |
| `prepare` | `GridKitQueryPrepare<TQuery>` | Optional transform applied before execution; inject runtime params (auth, tenant, pagination) |
| `inferOptions` | `Omit<InferTablePayloadOptions, 'title'>` | Options forwarded to `inferTablePayload` (e.g. per-column `hints`) |
| `renderLoading` | `() => ReactNode` | Custom loading state |
| `renderError` | `(error: unknown) => ReactNode` | Custom error state |

#### Types

```ts
interface GridKitTableDef<TQuery = unknown> {
  type: 'gridkit-table'
  title?: string
  query: TQuery
}

type GridKitQueryExecutor<TQuery = unknown> = (
  query: TQuery,
) => Promise<Record<string, unknown>[]>

type GridKitQueryPrepare<TQuery> = (
  query: TQuery,
  params: QueryParams,
) => TQuery
```


### inferTablePayload

`inferTablePayload` converts raw DB rows into a `GridKitTablePayload` by inferring column types, labels, and widths automatically. It is also used internally by `GridKitTable`.

Use it directly when you already have rows from React Query, SWR, or any other source and want to skip writing column definitions:

```tsx
import { GridKitAutoTable, inferTablePayload } from '@loykin/gridkit'

const { data: rows } = useQuery(['users'], fetchUsers)

const payload = inferTablePayload(rows ?? [], { title: 'Users' })
// → { type: 'gridkit-table', columns: [...auto-inferred], rows }

<GridKitAutoTable payload={payload} enableSorting tableHeight={400} />
```

#### Inference rules

| Column attribute | Inference logic |
|---|---|
| `type` | `boolean` if all values are boolean; `number` if all numeric; `date` if all ISO 8601 strings; otherwise `text` |
| `label` | `snake_case` and `camelCase` converted to Title Case |
| `align` | `'right'` for `number` columns; otherwise default |
| `flex` | Estimated proportional width; `boolean` → 0.6, ID/code keys → 0.7, `number` → 0.8, `date` → 1.0, description/content keys → 1.8, default → 1.0 |

#### `InferTablePayloadOptions`

```ts
interface InferTablePayloadOptions {
  title?: string
  hints?: Record<string, Partial<GridKitTableColumn>>
}
```

Use `hints` to override any inferred field per column:

```tsx
inferTablePayload(rows, {
  title: 'Orders',
  hints: {
    total:    { type: 'number', align: 'right', flex: 1.2 },
    order_id: { label: 'Order #' },
  },
})
```

## Theming and styling

### Theming

GridKit has two customization surfaces:

1. CSS variables for colours, spacing, fonts and backgrounds: anything that is a design token.

```css
:root {
  --gridkit-header-background: #0f172a;
  --gridkit-header-foreground: #f8fafc;
  --gridkit-border: #e2e8f0;
  --gridkit-radius: 0.75rem;
}
```

2. The `classNames` prop, for layout utilities, shadows and hover effects that have no CSS variable. Colours and spacing that have a `--gridkit-*` token belong in the variables.

```tsx
// Good — structure/layout that has no --gridkit-* equivalent
<DataGrid
  classNames={{
    frame: 'shadow-md',
    row:       'hover:bg-blue-50',
    footer:    'border-t',
  }}
  ...
/>

// Avoid — use CSS variables instead
<DataGrid
  classNames={{
    header: 'bg-slate-900 text-white',  // → --gridkit-header-background / --gridkit-header-foreground
    cell:   'px-4',                     // → --gridkit-cell-padding (if exposed)
  }}
  ...
/>
```

With shadcn/ui, the `--gridkit-*` variables fall back to your shadcn CSS variables, so no setup is needed.

Without shadcn/ui, built-in defaults apply.

To customize, override only the variables you need:

```css
:root {
  --gridkit-background: #ffffff;
  --gridkit-foreground: #0a0a0a;
  --gridkit-border: #e5e7eb;
  --gridkit-primary: #3b82f6;
  --gridkit-muted: #f5f5f5;
  --gridkit-muted-foreground: #6b7280;
  --gridkit-header-background: var(--gridkit-muted);
  --gridkit-header-foreground: var(--gridkit-muted-foreground);
  --gridkit-header-border: var(--gridkit-border);
  --gridkit-header-control-background: var(--gridkit-header-background);
  --gridkit-header-control-foreground: var(--gridkit-header-foreground);
  --gridkit-header-control-border: var(--gridkit-header-border);
  --gridkit-header-popover-background: var(--gridkit-header-background);
  --gridkit-header-popover-foreground: var(--gridkit-header-foreground);
  --gridkit-header-popover-border: var(--gridkit-header-border);
  --gridkit-control-background: var(--gridkit-background);
  --gridkit-control-foreground: var(--gridkit-foreground);
  --gridkit-control-border: var(--gridkit-border);
  --gridkit-footer-background: var(--gridkit-background);
  --gridkit-footer-foreground: var(--gridkit-muted-foreground);
  --gridkit-footer-border: var(--gridkit-border);
  --gridkit-radius: 0.5rem;
}

.dark {
  --gridkit-background: #0a0a0a;
  --gridkit-foreground: #fafafa;
  --gridkit-border: rgba(255, 255, 255, 0.1);
  --gridkit-primary: #6366f1;
  --gridkit-muted: #1a1a1a;
  --gridkit-muted-foreground: #a1a1aa;
  --gridkit-header-background: var(--gridkit-muted);
  --gridkit-header-foreground: var(--gridkit-muted-foreground);
  --gridkit-header-border: var(--gridkit-border);
  --gridkit-header-control-background: var(--gridkit-header-background);
  --gridkit-header-control-foreground: var(--gridkit-header-foreground);
  --gridkit-header-control-border: var(--gridkit-header-border);
  --gridkit-header-popover-background: var(--gridkit-header-background);
  --gridkit-header-popover-foreground: var(--gridkit-header-foreground);
  --gridkit-header-popover-border: var(--gridkit-header-border);
  --gridkit-control-background: var(--gridkit-background);
  --gridkit-control-foreground: var(--gridkit-foreground);
  --gridkit-control-border: var(--gridkit-border);
  --gridkit-footer-background: var(--gridkit-background);
  --gridkit-footer-foreground: var(--gridkit-muted-foreground);
  --gridkit-footer-border: var(--gridkit-border);
}
```

### UI adapters

GridKit owns table structure, virtualization, and state. An optional UI adapter
supplies two recipes:

- component recipe: Badge, Button, Input, Checkbox, Select, and Popover
- appearance recipe: a scoped root class, design tokens, and synchronized
  metrics for the grid frame, header, rows, cells, selection column, controls,
  footer, borders, typography, hover, focus, and elevation

This keeps one stable grid DOM while making the entire grid belong to the
selected design system. Without `uiAdapter`, the built-in components and
appearance continue to work exactly as before. Missing component slots fall
back to the built-in components.

#### Material UI

Install Material UI in the consuming application, then use the optional
subpath:

```tsx
import { DataGrid } from '@loykin/gridkit'
import { MuiGridKitProvider } from '@loykin/gridkit/adapters/mui'
import { ThemeProvider, createTheme } from '@mui/material/styles'

const theme = createTheme()

<ThemeProvider theme={theme}>
  <MuiGridKitProvider preset="data-grid" density="standard">
    <DataGrid data={rows} columns={columns} />
  </MuiGridKitProvider>
</ThemeProvider>
```

`muiAdapter` is also exported as a ready-to-use adapter created from MUI's
default theme. Use `createMuiAdapter(theme)` when the application has a custom
MUI theme and a provider is not convenient. `MuiGridKitProvider` reads the
active MUI Theme automatically, so palette, shape, typography, elevation, and
real MUI controls stay in sync when the theme changes.

MUI has two distinct table families, so the adapter keeps their native sizing
vocabulary:

```tsx
// MUI X DataGrid-compatible visual configuration
<MuiGridKitProvider
  preset="data-grid"
  density="compact"
  columnHeaderHeight={48}
  rowHeight={40}
>
  <DataGrid data={rows} columns={columns} />
</MuiGridKitProvider>

// Material UI Table-compatible visual configuration
<MuiGridKitProvider preset="table" size="small">
  <DataGrid data={rows} columns={columns} />
</MuiGridKitProvider>
```

The `data-grid` preset defaults to MUI X standard geometry (56px header, 52px
rows). It accepts MUI X's `density`, `columnHeaderHeight`, and `rowHeight`
names. The `table` preset accepts Material UI Table's `size="small | medium"`.
GridKit data, column, and feature props remain unchanged because GridKit still
owns the table engine.

Theme overrides for the real adapter components (`MuiButton`, `MuiCheckbox`,
`MuiTextField`, `MuiSelect`, `MuiPopover`, and `MuiChip`) apply normally.
`MuiDataGrid` and `MuiTableCell` component overrides do not apply because
GridKit intentionally retains its own virtualized grid DOM; customize those
structural slots through GridKit tokens, `classNames`, or `styles`.

#### shadcn/ui

shadcn components live inside the consuming application, so pass those local
components to the factory:

```tsx
import { DataGrid } from '@loykin/gridkit'
import { createShadcnAdapter } from '@loykin/gridkit/adapters/shadcn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const shadcnAdapter = createShadcnAdapter({
  Badge,
  Button,
  Input,
  Checkbox,
  Popover,
  PopoverTrigger,
  PopoverContent,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
})

<DataGrid uiAdapter={shadcnAdapter} data={rows} columns={columns} />
```

The shadcn adapter uses the standard shadcn table recipe by default and accepts
the same `density` options as its optional second argument.

Adapter metrics are defaults, not locks. Explicit grid configuration wins:

```tsx
<DataGrid
  uiAdapter={muiAdapter}
  headerHeight={44}
  rowHeight={36}
  checkboxConfig={{ ...checkboxConfig, columnWidth: 52 }}
/>
```

`headerHeight` is a layout input as well as a paint value. GridKit uses the
resolved value for grouped-header geometry and also exposes it as
`--gridkit-header-height` so header controls remain aligned. An explicit
`headerHeight` prop overrides the adapter metric; changing only the CSS variable
does not change the layout plan.

`rowHeight` follows the same resolution path: the resolved value drives the row
DOM geometry (data and group rows), virtualizer estimate, and `--gridkit-row-height`. Use
`estimateRowHeight` only when variable-height rows need a different initial
virtualizer estimate.

Use `GridKitProvider` when the same adapter should apply to multiple views:

```tsx
<GridKitProvider adapter={muiAdapter}>
  <DataGrid data={rows} columns={columns} />
</GridKitProvider>
```

Adapter boundaries are intentionally one-way:

- GridKit core owns data, state, column capabilities, feature flags, event
  semantics, virtualization, and layout structure.
- Adapters may replace declared UI component slots and provide scoped visual
  tokens or geometry metrics.
- Adapters must not enable or disable sorting, filtering, grouping, selection,
  pinning, hiding, reordering, editing, or other core behavior.
- Without an adapter, component markup, feature availability, events, and
  default geometry remain backward-compatible.

#### All `--gridkit-*` Variables

| Variable | Description |
|---|---|
| `--gridkit-background` | Table / cell background |
| `--gridkit-foreground` | Default text color |
| `--gridkit-popover` | Dropdown / popover background |
| `--gridkit-popover-foreground` | Dropdown text color |
| `--gridkit-primary` | Primary accent (active page button, checkboxes) |
| `--gridkit-primary-foreground` | Text on primary backgrounds |
| `--gridkit-secondary` | Secondary background |
| `--gridkit-secondary-foreground` | Secondary text |
| `--gridkit-muted` | Muted surface background |
| `--gridkit-muted-foreground` | Muted text (placeholders, hints) |
| `--gridkit-header-background` | Table header and filter row background. Defaults to `--gridkit-muted` |
| `--gridkit-header-foreground` | Table header text color. Defaults to `--gridkit-muted-foreground` |
| `--gridkit-header-border` | Header row, header cell, and filter row border color. Defaults to `--gridkit-border` |
| `--gridkit-header-control-background` | Header filter input/select background. Defaults to `--gridkit-header-background` |
| `--gridkit-header-control-foreground` | Header filter input/select text color. Defaults to `--gridkit-header-foreground` |
| `--gridkit-header-control-border` | Header filter input/select/checkbox border color. Defaults to `--gridkit-header-border` |
| `--gridkit-header-control-placeholder` | Header filter input placeholder color. Defaults to a translucent `--gridkit-header-control-foreground` |
| `--gridkit-header-popover-background` | Header-origin popover background. Defaults to `--gridkit-header-background` |
| `--gridkit-header-popover-foreground` | Header-origin popover text color. Defaults to `--gridkit-header-foreground` |
| `--gridkit-header-popover-border` | Header-origin popover border color. Defaults to `--gridkit-header-border` |
| `--gridkit-accent` | Hover / accent background |
| `--gridkit-accent-foreground` | Accent text |
| `--gridkit-destructive` | Destructive action color |
| `--gridkit-border` | Border color |
| `--gridkit-input` | Input border fallback. Defaults to framework `--input` when available |
| `--gridkit-control-background` | Input, select, and checkbox control background. Defaults to `--gridkit-background` |
| `--gridkit-control-foreground` | Input and select text color. Defaults to `--gridkit-foreground` |
| `--gridkit-control-border` | Input, select, and checkbox border color. Defaults to `--gridkit-input` |
| `--gridkit-control-placeholder` | Input placeholder color. Defaults to `--gridkit-muted-foreground` |
| `--gridkit-popover-border` | Generic popover and action menu border color. Defaults to a translucent `--gridkit-foreground` |
| `--gridkit-popover-option-hover-background` | Generic popover option hover background. Defaults to `--gridkit-muted` |
| `--gridkit-popover-section-foreground` | Generic popover section label color. Defaults to `--gridkit-muted-foreground` |
| `--gridkit-footer-background` | Footer surface background. Defaults to `--gridkit-background` |
| `--gridkit-footer-foreground` | Footer text color. Defaults to `--gridkit-muted-foreground` |
| `--gridkit-footer-border` | Footer border color token for custom footer styles. Defaults to `--gridkit-border`; the built-in footer wrapper does not draw a border by default |
| `--gridkit-container-border` | Outer frame border color. Defaults to `--gridkit-border`. Set to `transparent` to hide; use `styles={{ frame: { border: 'none' } }}` to remove the border entirely (no 1 px space) |
| `--gridkit-ring` | Focus ring color |
| `--gridkit-radius` | Border radius base value |

### `classNames` and `styles` Reference

Each view accepts a `classNames` prop for class injection and a `styles` prop for inline `CSSProperties`. Both share the same slot keys.

#### Base slots — all views

```ts
interface GridKitClassNames {
  root?: string      // outermost shell (.gridkit-shell)
  toolbar?: string   // toolbar wrapper (.gridkit-toolbar-frame)
  frame?: string     // bordered outer frame — carries border/radius (.gridkit-frame)
  frameInner?: string // inner scroll/clip container (.gridkit-frame-inner)
  content?: string   // inner data region (view-specific element)
  header?: string    // header area (.gridkit-header) — Table only
  body?: string      // body wrapper (.gridkit-body-wrapper) — Table only
  footer?: string    // footer area (.gridkit-footer)
  empty?: string     // empty state (.gridkit-empty)
  error?: string     // error state (.gridkit-error)
  loading?: string   // loading skeleton (.gridkit-loading-cell)
  loadMore?: string  // infinite scroll trigger — Table, Card, List
}
```

`header` and `body` are Table-only slots. On Card/List/Chat they are accepted but ignored.

#### `DataGridClassNames` — `DataGrid`, `DataGridInfinity`, `DataGridDrag`

```ts
interface DataGridClassNames extends GridKitClassNames {
  headerCell?: string  // individual header cell (.gridkit-header-cell)
  row?: string         // body row (.gridkit-row)
  groupRow?: string    // group header row (.gridkit-group-row); `row` does not apply to it
  cell?: string        // body cell (.gridkit-cell)
}
```

#### `DataGridCardClassNames` — `DataGridCard`

```ts
interface DataGridCardClassNames extends GridKitClassNames {
  card?: string  // individual card item (.gridkit-card)
}
```

#### `DataGridListClassNames` — `DataGridList`

```ts
interface DataGridListClassNames extends GridKitClassNames {
  item?: string  // individual list item (.gridkit-list-item)
}
```

#### `DataGridChatClassNames` — `DataGridChat`

```ts
interface DataGridChatClassNames extends GridKitClassNames {
  messageWrapper?: string   // per-message wrapper
  daySeparator?: string     // separator injected between days
  unreadMarker?: string     // unread marker injected before a message
  typingIndicator?: string  // typing indicator rendered after the latest message
  loadPrevious?: string     // load-previous sentinel wrapper
  // note: loadMore is not used in Chat — chat loads backward via loadPrevious
}
```

#### `DataGridAgentChatClassNames` — `DataGridAgentChat`

```ts
interface DataGridAgentChatClassNames extends DataGridChatClassNames {
  event?: string      // per-event shell
  message?: string    // message bubble
  toolCall?: string   // tool call event
  toolResult?: string // tool result event
  artifact?: string   // artifact event
  status?: string     // status event
  user?: string       // user-role message
  assistant?: string  // assistant-role message
  system?: string     // system-role message
  tool?: string       // tool name label
  label?: string      // event type label
  eventBody?: string  // event body content
  code?: string       // code/JSON block
  actions?: string    // per-event action buttons
}
```

#### `styles` merge policy

User `styles` generally override internal styles. The table reserves header and body cell
widths and border-box sizing for alignment. The virtual spacer also owns its height and leading
offset. A typical row merges styles as follows.

```ts
style={{ ...internalStyle, ...styles?.row }}
```

Overriding these structural properties breaks layout:

| Slot | Protected properties |
|---|---|
| `row`, `groupRow` | `transform`, `position`, `height`, `width` |
| `cell` | `width`, `position`, `left`, `right` |
| `frame` | `overflow`, `height`, `maxHeight` |
| `body` | `overflow`, `height` |

Use CSS variables (`--gridkit-*`) for colors, spacing, and typography. Reserve `styles` for CSS variable injection or cases where no token exists:

```tsx
// Scope a CSS variable to one grid instance
<DataGrid
  styles={{ frame: { '--gridkit-radius': '0px' } as React.CSSProperties }}
  ...
/>

// Remove the outer border entirely (including its 1 px space)
<DataGrid
  styles={{ frame: { border: 'none' } }}
  ...
/>
```

## Props reference

#### Shared Props (`DataGrid`, `DataGridInfinity`, `DataGridDrag`, `DataGridCard`)

##### Data & Display

| Prop | Type | Default | Description |
|---|---|---|---|
| `data` | `T[]` | `[]` | Row data |
| `dataStore` | `DataStore<T>` | — | Map-based store for real-time updates. Mutually exclusive with `data` |
| `queryMode` | `'client' \| 'backend'` | `'client'` | In backend mode, sorting, filtering, search, and pagination call `dataStore.query()` |
| `columns` | `DataGridColumnDef<T>[]` | — | Column definitions |
| `error` | `Error \| null` | — | Display error state |
| `isLoading` | `boolean` | — | Show loading skeleton |
| `emptyMessage` | `string` | — | Message when data is empty |
| `emptyContent` | `ReactNode` | — | Custom empty state UI (overrides `emptyMessage`) |
| `showHeader` | `boolean` | `true` | Show/hide the header row |
| `fillContainer` | `boolean` | `false` | Fit inside an explicit parent height while keeping short content natural and scrolling only the body on overflow. Works across all view variants |
| `fillParent` | `boolean` | `false` | Fill a parent-owned height. The parent must supply a real height via a fixed size or a flex chain with `min-height: 0`. Works across all view variants |
| `tableHeight` | `string \| number \| 'auto'` | `'auto'` | Fixed height; enables internal scroll and virtualization |
| `maxTableHeight` | `string \| number` | — | Cap height; grows with content up to this limit, then scrolls |
| `minTableHeight` | `string \| number` | — | Floor height; content shorter than this keeps minimum space |
| `rowHeight` | `number` | `33` | Minimum height of data and group rows in px (also sets virtualizer estimate) |
| `estimateRowHeight` | `number` | — | Override virtualizer estimate independently of `rowHeight` |
| `overscan` | `number` | `10` | Rows to render outside the visible area |
| `bordered` | `boolean` | `false` | Show vertical dividers between columns |
| `tableWidthMode` | `'spacer' \| 'fill-last' \| 'independent'` | `'spacer'` | With `fill-last`, the last unpinned column takes any spare width. It keeps its base size when space runs out. Oversized content clips at the cell edge by default. Include padding in the size you allocate for custom controls |
| `onRowClick` | `(row: T) => void` | — | Row click handler |
| `rowCursor` | `boolean` | on when `onRowClick` is set | Pointer cursor and clickable hover on rows, list items and cards. `true` or `false` overrides the default |
| `classNames` | `DataGridClassNames` | — | Slot-based class injection (`root`, `frame`, `header`, `body`, `footer`, `row`, `cell`, …) |
| `styles` | `DataGridStyles` | — | Slot-based inline styles; same keys as `classNames`. Use for CSS variable injection or structural overrides |
| `icons` | `DataGridIcons` | — | Override any built-in icon slot |

##### Headers

| Prop | Type | Default | Description |
|---|---|---|---|
| `headerGroupLayout` | `'padded' \| 'span'` | `'padded'` | Header group layout. `span` lets ungrouped leaf headers occupy the full grouped header height |
| `enableColumnMenu` | `boolean` | `false` | Show a ⋯ menu button inside each column header |
| `renderColumnMenu` | `(col: Column<T>, table: Table<T>, close: () => void, ctx: ColumnMenuContext) => ReactNode` | — | Custom column header menu. `ctx` provides pre-resolved `canSort`, `canFilter`, `canPin` flags |

##### Sorting

| Prop | Type | Default | Description |
|---|---|---|---|
| `enableSorting` | `boolean` | `true` | Enable column sorting |
| `enableMultiSort` | `boolean` | `false` | Enable Shift+click multi-column sorting |
| `maxMultiSortColCount` | `number` | `3` | Maximum sorted columns when multi-sort is enabled |
| `initialSorting` | `SortingState` | — | Initial sort state |
| `onSortingChange` | `(s: SortingState) => void` | — | Called on sort change |
| `manualSorting` | `boolean` | `false` | Disable client-side sort; handle externally |

##### Filtering

| Prop | Type | Default | Description |
|---|---|---|---|
| `enableColumnFilters` | `boolean` | `false` | Show per-column filter UI |
| `filterDisplay` | `'row' \| 'icon'` | `'row'` | Filter as dedicated row or icon inside header cell |
| `customFilterComponents` | `Record<string, ComponentType<CustomFilterProps<T, any>>>` | — | Register custom filter UI by `filterType` |
| `manualFiltering` | `boolean` | `false` | Disable client-side filtering; handle externally |
| `columnFilters` | `ColumnFiltersState` | — | Controlled column filter state |
| `onColumnFiltersChange` | `(f: ColumnFiltersState) => void` | — | Called on filter change |
| `globalFilter` | `string` | — | Controlled global search value |
| `onGlobalFilterChange` | `(v: string) => void` | — | Called on global search change |
| `searchableColumns` | `string[]` | — | Column keys included in global search |
| `headerLeft` | `ReactNode \| (table: Table<T>) => ReactNode` | — | Toolbar content on the left. Function form receives the table instance |
| `headerRight` | `ReactNode \| (table: Table<T>) => ReactNode` | — | Toolbar content on the right. Function form receives the table instance |

Per-column filter UI can be tuned with `column.meta.filterParams`:

```tsx
const columns = [
  {
    accessorKey: 'country',
    meta: {
      filterType: 'multi-select',
      filterParams: {
        width: 280,
        maxOptionsHeight: 320,
      },
    },
  },
  {
    accessorKey: 'description',
    meta: {
      filterType: 'text',
      filterParams: {
        width: 320,
        placeholder: 'Search description…',
      },
    },
  },
]
```

`width` applies to filter popovers opened from header filter icons and to row-mode multi-select popups. It intentionally does not resize the column menu popover, which also contains sort and pinning actions.

Custom filter UI can replace any built-in filter type. The second type parameter `V` on `CustomFilterProps` is the filter value type, so each component declares its own value shape without casts:

```tsx
import type { CustomFilterProps } from '@loykin/gridkit'

type DateTimeRange = [string, string] | undefined

function MyDateTimeRangeFilter<T extends object>({
  value,
  onChange,
  close,
}: CustomFilterProps<T, DateTimeRange>) {
  const [start = '', end = ''] = value ?? ['', '']

  return (
    <DateTimeRangePicker
      start={start}
      end={end}
      onChange={(nextStart, nextEnd) => onChange([nextStart, nextEnd])}
      onApply={close}
    />
  )
}

<DataGrid
  columns={[
    { accessorKey: 'timestamp', header: 'Time', meta: { filterType: 'datetime-range' } },
  ]}
  enableColumnFilters
  filterDisplay="icon"
  customFilterComponents={{
    'datetime-range': MyDateTimeRangeFilter,
  }}
/>
```

##### Column Sizing

| Prop | Type | Default | Description |
|---|---|---|---|
| `enableColumnResizing` | `boolean` | `true` | Enable drag-to-resize columns |
| `columnResizeMode` | `'onChange' \| 'onEnd'` | `'onChange'` | When resize updates are applied |
| `columnSizingMode` | `'auto' \| 'flex' \| 'fixed'` | `'flex'` | `'flex'`: `meta.flex` columns share the width the other columns leave, `meta.autoSize` columns fit their content, the rest use `size`. `'auto'`: like `'flex'`, but every non-flex column fits its content. `'fixed'`: every column uses its `size`; `meta.flex` and `meta.autoSize` are ignored |
| `columnSizing` | `ColumnSizingState` | — | Initial column widths, treated as set by the user |
| `onColumnSizingChange` | `(s: ColumnSizingState) => void` | — | Called with the widths the user set when they change; computed flex and auto widths are left out |

##### Visibility & Pinning

| Prop | Type | Default | Description |
|---|---|---|---|
| `visibilityState` | `VisibilityState` | — | Controlled column visibility |
| `onColumnVisibilityChange` | `(v: VisibilityState) => void` | — | Called when column visibility changes |
| `initialPinning` | `ColumnPinningState` | — | Initial pinned columns `{ start: [...], end: [...] }` |
| `enableColumnPinning` | `boolean` | `false` | Show pin/unpin menu inside each column header |
| `enableColumnReordering` | `boolean` | `false` | Enable drag-to-reorder columns by dragging the header |

##### Row Expansion

| Prop | Type | Default | Description |
|---|---|---|---|
| `enableExpanding` | `boolean` | `false` | Enable collapsible sub-rows |
| `getSubRows` | `(row: T, index: number) => T[] \| undefined` | — | Extract sub-rows from a row item |
| `renderDetailRow` | `(row: Row<unknown>) => ReactNode` | — | Render a master-detail panel below each row. Use `ExpandToggleCell` in a column to toggle |

##### Row Grouping

| Prop | Type | Default | Description |
|---|---|---|---|
| `enableGrouping` | `boolean` | `false` | Enable grouping rows by column value |
| `grouping` | `GroupingState` | — | Controlled array of column IDs to group by |
| `onGroupingChange` | `(grouping: GroupingState) => void` | — | Called when grouping changes |
| `renderGroupRow` | `(row: Row<T>) => ReactNode` | — | Custom group header renderer |

##### Selection

| Prop | Type | Default | Description |
|---|---|---|---|
| `checkboxConfig` | `CheckboxConfig<T>` | — | Row checkbox selection configuration |

##### State Persistence

| Prop | Type | Default | Description |
|---|---|---|---|
| `tableKey` | `string` | — | Key for in-memory Zustand state persistence |
| `syncState` | `boolean` | `false` | Sync pagination and search state (requires `tableKey`) |
| `statePersistence` | `GridKitStatePersistence` | — | Load/save grid preferences through localStorage, backend APIs, etc. Requires `tableKey` |

##### Callbacks

| Prop | Type | Default | Description |
|---|---|---|---|
| `onTableReady` | `(table: Table<T>) => void` | — | Called when TanStack Table instance is ready |
| `onCellValueChange` | `(rowId: string, columnId: string, value: unknown) => void` | — | Called when the user commits an inline cell edit |
| `onColumnOrderChange` | `(order: string[]) => void` | — | Called when column order changes via drag |
| `onColumnPinningChange` | `(pinning: ColumnPinningState) => void` | — | Called when column pinning changes |

##### Advanced

| Prop | Type | Default | Description |
|---|---|---|---|
| `tableOptions` | `PassthroughTableOptions<T>` | — | Escape hatch for advanced TanStack Table options |

```tsx
<DataGrid
  tableKey="users-grid"
  statePersistence={{
    load: async (tableKey) => api.get(`/grid-preferences/${tableKey}`),
    save: async (tableKey, state) => {
      await api.put(`/grid-preferences/${tableKey}`, state)
    },
    debounce: 500,
    include: [
      'columnSizing',
      'columnOrder',
      'columnPinning',
      'columnVisibility',
      'sorting',
      'pageSize',
    ],
  }}
/>
```

#### `DataGrid`-only Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `pagination` | `DataGridPaginationConfig` | — | Enables TanStack pagination. Omit to disable |
| `footer` | `(table: Table<T>) => ReactNode` | — | Render slot below the grid (pagination bar, totals row, etc.) |
| `tableRef` | `RefObject<Table<T> \| null>` | — | Ref populated with the TanStack Table instance |

#### `DataGridInfinity`-only Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `hasNextPage` | `boolean` | — | Whether more pages exist |
| `isFetchingNextPage` | `boolean` | — | Show loading indicator at bottom |
| `fetchNextPage` | `() => void` | — | Called to load the next page |
| `rootMargin` | `string` | `'100px'` | IntersectionObserver `rootMargin` for early trigger |

#### `DataGridDrag`-only Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `getRowId` | `(row: T, index: number) => string` | — | **Required.** Stable unique id per row |
| `onRowReorder` | `(newData: T[]) => void` | — | Called with the full reordered data array after each drag |

## Migration notes

Upgrade notes per release are in [docs/migration/](docs/migration/).

## Contributing

[AGENTS.md](AGENTS.md) and [docs/README.md](docs/README.md) describe the architecture, rules and tests.

## License

MIT
