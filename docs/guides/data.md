# Data

> Read this when: loading data from a server (backend query mode, server-side sorting/filtering/pagination) or pushing real-time updates (DataStore).

## Backend Query Mode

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

### Query Contract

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

`queryMode="backend"` automatically sets `manualSorting`, `manualFiltering`, and `manualPagination` to `true` — client-side row processing is disabled entirely. You do not need to set these manually.

### Facets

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

#### Facet Cache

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

### Transactions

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

### Capabilities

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

## Server-Side Sorting & Filtering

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

## DataStore (Real-Time Updates)

For high-frequency updates (WebSocket, polling) — only changed rows are re-evaluated:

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

### `refetch()`

Re-runs the last query with the same parameters — useful for polling or triggering a refresh after an external data change:

```ts
// Refresh every 30 seconds
useEffect(() => {
  const id = setInterval(() => store.refetch(), 30_000)
  return () => clearInterval(id)
}, [store])
```

### Deferred first query (`ready`)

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

### `transformRow`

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
