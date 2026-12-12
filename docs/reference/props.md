# Props reference

> Read this when: looking up a prop of `DataGrid` and its variants.

## Props

### Shared Props (`DataGrid`, `DataGridInfinity`, `DataGridDrag`, `DataGridCard`)

#### Data & Display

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
| `tableHeight` | `string \| number \| 'auto'` | `'auto'` | Fixed height — enables internal scroll and virtualization |
| `maxTableHeight` | `string \| number` | — | Cap height — grows with content up to this limit, then scrolls |
| `minTableHeight` | `string \| number` | — | Floor height — content shorter than this keeps minimum space |
| `rowHeight` | `number` | `33` | Row height in px (also sets virtualizer estimate) |
| `estimateRowHeight` | `number` | — | Override virtualizer estimate independently of `rowHeight` |
| `overscan` | `number` | `10` | Rows to render outside the visible area |
| `bordered` | `boolean` | `false` | Show vertical dividers between columns |
| `tableWidthMode` | `'spacer' \| 'fill-last' \| 'independent'` | `'spacer'` | How remaining horizontal space is distributed |
| `onRowClick` | `(row: T) => void` | — | Row click handler |
| `rowCursor` | `boolean` | `false` | Show pointer cursor on rows |
| `classNames` | `DataGridClassNames` | — | Slot-based class injection (`root`, `frame`, `header`, `body`, `footer`, `row`, `cell`, …) |
| `styles` | `DataGridStyles` | — | Slot-based inline styles — same keys as `classNames`. Use for CSS variable injection or structural overrides |
| `icons` | `DataGridIcons` | — | Override any built-in icon slot |

#### Headers

| Prop | Type | Default | Description |
|---|---|---|---|
| `headerGroupLayout` | `'padded' \| 'span'` | `'padded'` | Header group layout. `span` lets ungrouped leaf headers occupy the full grouped header height |
| `enableColumnMenu` | `boolean` | `false` | Show a ⋯ menu button inside each column header |
| `renderColumnMenu` | `(col: Column<T>, table: Table<T>, close: () => void, ctx: ColumnMenuContext) => ReactNode` | — | Custom column header menu. `ctx` provides pre-resolved `canSort`, `canFilter`, `canPin` flags |

#### Sorting

| Prop | Type | Default | Description |
|---|---|---|---|
| `enableSorting` | `boolean` | `true` | Enable column sorting |
| `enableMultiSort` | `boolean` | `false` | Enable Shift+click multi-column sorting |
| `maxMultiSortColCount` | `number` | `3` | Maximum sorted columns when multi-sort is enabled |
| `initialSorting` | `SortingState` | — | Initial sort state |
| `onSortingChange` | `(s: SortingState) => void` | — | Called on sort change |
| `manualSorting` | `boolean` | `false` | Disable client-side sort — handle externally |

#### Filtering

| Prop | Type | Default | Description |
|---|---|---|---|
| `enableColumnFilters` | `boolean` | `false` | Show per-column filter UI |
| `filterDisplay` | `'row' \| 'icon'` | `'row'` | Filter as dedicated row or icon inside header cell |
| `customFilterComponents` | `Record<string, ComponentType<CustomFilterProps<T, any>>>` | — | Register custom filter UI by `filterType` |
| `manualFiltering` | `boolean` | `false` | Disable client-side filtering — handle externally |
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

Custom filter UI can replace any built-in filter type. The second type parameter `V` on `CustomFilterProps` types the filter value — each component can declare its own value shape with no casting required:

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

#### Column Sizing

| Prop | Type | Default | Description |
|---|---|---|---|
| `enableColumnResizing` | `boolean` | `true` | Enable drag-to-resize columns |
| `columnResizeMode` | `'onChange' \| 'onEnd'` | `'onChange'` | When resize updates are applied |
| `columnSizingMode` | `'auto' \| 'flex' \| 'fixed'` | `'flex'` | Column width strategy |
| `columnSizing` | `ColumnSizingState` | — | Initial column widths |
| `onColumnSizingChange` | `(s: ColumnSizingState) => void` | — | Called on column resize |

#### Visibility & Pinning

| Prop | Type | Default | Description |
|---|---|---|---|
| `visibilityState` | `VisibilityState` | — | Controlled column visibility |
| `onColumnVisibilityChange` | `(v: VisibilityState) => void` | — | Called when column visibility changes |
| `initialPinning` | `ColumnPinningState` | — | Initial pinned columns `{ left: [...], right: [...] }` |
| `enableColumnPinning` | `boolean` | `false` | Show pin/unpin menu inside each column header |
| `enableColumnReordering` | `boolean` | `false` | Enable drag-to-reorder columns by dragging the header |

#### Row Expansion

| Prop | Type | Default | Description |
|---|---|---|---|
| `enableExpanding` | `boolean` | `false` | Enable collapsible sub-rows |
| `getSubRows` | `(row: T, index: number) => T[] \| undefined` | — | Extract sub-rows from a row item |
| `renderDetailRow` | `(row: Row<unknown>) => ReactNode` | — | Render a master-detail panel below each row. Use `ExpandToggleCell` in a column to toggle |

#### Row Grouping

| Prop | Type | Default | Description |
|---|---|---|---|
| `enableGrouping` | `boolean` | `false` | Enable grouping rows by column value |
| `grouping` | `GroupingState` | — | Controlled array of column IDs to group by |
| `onGroupingChange` | `(grouping: GroupingState) => void` | — | Called when grouping changes |
| `renderGroupRow` | `(row: Row<T>) => ReactNode` | — | Custom group header renderer |

#### Selection

| Prop | Type | Default | Description |
|---|---|---|---|
| `checkboxConfig` | `CheckboxConfig<T>` | — | Row checkbox selection configuration |

#### State Persistence

| Prop | Type | Default | Description |
|---|---|---|---|
| `tableKey` | `string` | — | Key for in-memory Zustand state persistence |
| `syncState` | `boolean` | `false` | Sync pagination and search state (requires `tableKey`) |
| `statePersistence` | `GridKitStatePersistence` | — | Load/save grid preferences through localStorage, backend APIs, etc. Requires `tableKey` |

#### Callbacks

| Prop | Type | Default | Description |
|---|---|---|---|
| `onTableReady` | `(table: Table<T>) => void` | — | Called when TanStack Table instance is ready |
| `onCellValueChange` | `(rowId: string, columnId: string, value: unknown) => void` | — | Called when the user commits an inline cell edit |
| `onColumnOrderChange` | `(order: string[]) => void` | — | Called when column order changes via drag |
| `onColumnPinningChange` | `(pinning: ColumnPinningState) => void` | — | Called when column pinning changes |

#### Advanced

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

### `DataGrid`-only Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `pagination` | `DataGridPaginationConfig` | — | Enables TanStack pagination. Omit to disable |
| `footer` | `(table: Table<T>) => ReactNode` | — | Render slot below the grid (pagination bar, totals row, etc.) |
| `tableRef` | `RefObject<Table<T> \| null>` | — | Ref populated with the TanStack Table instance |

### `DataGridInfinity`-only Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `hasNextPage` | `boolean` | — | Whether more pages exist |
| `isFetchingNextPage` | `boolean` | — | Show loading indicator at bottom |
| `fetchNextPage` | `() => void` | — | Called to load the next page |
| `rootMargin` | `string` | `'100px'` | IntersectionObserver `rootMargin` for early trigger |

### `DataGridDrag`-only Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `getRowId` | `(row: T, index: number) => string` | — | **Required.** Stable unique id per row |
| `onRowReorder` | `(newData: T[]) => void` | — | Called with the full reordered data array after each drag |
