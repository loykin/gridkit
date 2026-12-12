# Layout and performance

> Read this when: sizing a view to its container (fixed height, `fillContainer`, `fillParent`) or keeping large data fast.

## Performance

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

For large table views, set a fixed `tableHeight` so virtualization can keep DOM work bounded to the visible rows plus overscan. `DataGridList` and `DataGridCard` support opt-in virtualization with `enableVirtualization` — a fixed `containerHeight`, `tableHeight`, `fillContainer`, or `fillParent` is required to bound the scroll container. `DataGridChat` is currently non-virtualized because prepend anchoring and bottom stickiness need stricter scroll handling.

Use `fillContainer` when a grid should fit inside an existing app panel without forcing short data to stretch. Use `fillParent` when the grid should always fill a parent-owned height. Both props work across all view variants (`DataGrid`, `DataGridCard`, `DataGridList`, `DataGridChat`).

### Current Limits

- `DataGridCard` virtualization is opt-in (`enableVirtualization`). For large collections without a fixed height, add app-level paging or infinite loading instead.
- Inline editing is basic cell editing: double-click enters `meta.editCell`, and the editor must call `onCommit` or `onCancel`. Validation, row edit mode, async save states, and undo/redo are not built in.
- Accessibility is partial. Table roles, `aria-sort`, popover semantics and arrow-key cell navigation are present; screen-reader workflows are not tested.
- Performance guidance is threshold-based rather than benchmark-based. Table virtualization turns on for fixed-height tables at 100+ rows; real app performance still depends on cell render cost, filter/sort cost, and data stability.

## Fill Container Layout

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


## Fill Parent Layout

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
