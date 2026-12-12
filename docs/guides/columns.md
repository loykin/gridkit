# Columns

> Read this when: defining columns: `meta` options, header groups, wrapping and truncation, pinning, alignment.

## Column Definition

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
      pin: 'left',          // 'left' | 'right'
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

### Header Group Layout

`headerGroupLayout` controls how ungrouped leaf columns are rendered alongside group headers.

| Value | Behaviour |
|---|---|
| `'padded'` (default) | Ungrouped leaf columns show a blank placeholder cell in the group row. Layout is uniform — all header rows are the same height |
| `'span'` | Ungrouped leaf columns stretch to fill the full header height. No placeholder is rendered |

```tsx
// padded (default) — blank cell above "ID", full height group headers
<DataGrid columns={columns} />

// span — "ID" occupies both rows, no blank placeholder
<DataGrid columns={columns} headerGroupLayout="span" />
```

Group header resize is intentionally disabled. Group header width is always the sum of its leaf columns. Only leaf column resize handles are shown.

### Column `meta` Reference

| Field | Type | Description |
|---|---|---|
| `flex` | `number` | Flex ratio — distributes remaining container width proportionally |
| `width` | `number` | Fixed preferred column width in px |
| `autoSize` | `boolean` | Auto-fit column width to content via canvas text measurement |
| `minWidth` | `number` | Minimum column width in px |
| `maxWidth` | `number` | Maximum column width in px |
| `align` | `'left' \| 'center' \| 'right'` | Body cell alignment and default leaf header alignment |
| `headerAlign` | `'left' \| 'center' \| 'right'` | Override leaf header label and sort icon alignment; defaults to `align`. Filter, pin, and menu buttons keep their existing positions. |
| `pin` | `'left' \| 'right'` | Pin column at definition level |
| `wrap` | `boolean` | Allow multi-line content; row height adjusts automatically |
| `cellOverflow` | `'visible' \| 'hidden'` | Override cell overflow per column. Default is `clip`. Use `'visible'` for Badge, Avatar, or Chip components with border-radius or box-shadow. Content can escape the cell box but is still clipped by the table's scroll container — use a portal for dropdowns that must escape the table viewport |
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
