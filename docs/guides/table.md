# Table features

> Read this when: adding pagination, toolbar controls, selection, tree rows, grouping, icon overrides or TanStack options to `DataGrid`.

## Pagination

Pagination is opt-in. The `pagination` prop activates TanStack Table's pagination logic; the UI is injected separately so you can place it anywhere.

### Pagination Components

| Component | Description | Best placement |
|---|---|---|
| `DataGridPaginationBar` | Full bar: rows-per-page dropdown + page info + nav buttons | `footer` |
| `DataGridPaginationCompact` | Minimal: `< X / Y >` nav only | `headerRight` (toolbar) |
| `DataGridPaginationPages` | Numbered pages: `<< < 1 2 [3] … 20 > >>` | `footer` |

### Placement Options

**footer — below the grid**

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

**toolbar — inside the filter row**

```tsx
import { DataGrid, DataGridPaginationCompact } from '@loykin/gridkit'

<DataGrid
  data={rows}
  columns={columns}
  pagination={{ pageSize: 20 }}
  headerRight={(table) => <DataGridPaginationCompact table={table} />}
/>
```

**numbered pages**

```tsx
import { DataGrid, DataGridPaginationPages } from '@loykin/gridkit'

<DataGrid
  data={rows}
  columns={columns}
  pagination={{ pageSize: 10 }}
  footer={(table) => <DataGridPaginationPages table={table} className="grid-footer-pagination" siblingCount={2} />}
/>
```

**external — outside the DataGrid**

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

### Server-Side Pagination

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

### `DataGridPaginationConfig`

| Field | Type | Default | Description |
|---|---|---|---|
| `pageSize` | `number` | `20` | Initial page size |
| `pageIndex` | `number` | — | Controlled current page index (0-based) |
| `initialPageIndex` | `number` | `0` | Initial page index (0-based) |
| `pageCount` | `number` | — | Total page count for server-side (manual) pagination |
| `onPageChange` | `(pageIndex, pageSize) => void` | — | Called on every page or size change |

## Toolbar Components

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

## `CheckboxConfig<T>`

```ts
interface CheckboxConfig<T> {
  getRowId: (row: T) => string
  selectedIds: Set<string>
  onSelectAll: (rows: Row<T>[], checked: boolean) => void
  onSelectOne: (rowId: string, checked: boolean) => void
}
```

## Column Sizing Persistence

```tsx
// localStorage
const [sizing, setSizing] = useLocalStorageState('my-table-sizing', { defaultValue: {} })

<DataGrid
  columnSizing={sizing}
  onColumnSizingChange={setSizing}
  ...
/>
```

## Row Expansion (Tree)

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


## Row Grouping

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

> `GroupingState` is `string[]` from `@tanstack/react-table`.

## Icon Overrides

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


## Escape Hatch (`tableOptions`)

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
