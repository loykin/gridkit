# @loykin/gridkit

React components for tables, lists, cards and chat timelines, built on
[TanStack Table](https://tanstack.com/table). All of them take the same column definitions and share
sorting, filtering, search, pagination, server queries and real-time updates.

GridKit renders the markup: header, filter controls, rows, pagination, loading and empty states.
You style it with `--gridkit-*` CSS variables, `classNames` slots or the MUI and shadcn adapters. To
write the markup yourself, use TanStack Table directly. There is no spreadsheet-style editing or
copy/paste; for data entry, a spreadsheet grid such as `react-data-grid` fits better.

[npm](https://www.npmjs.com/package/@loykin/gridkit) · [playground](https://loykin.github.io/gridkit/)

## Components

| Component | Renders |
|---|---|
| `DataGrid` | Table (`role="table"`); rows are virtualized when the height is bounded (`tableHeight`, `fillContainer` or `fillParent`) |
| `DataGridInfinity` | Table that loads the next page on scroll |
| `DataGridDrag` | Table with drag-to-reorder rows (dnd-kit) |
| `DataGridList` | Your item renderer in a list |
| `DataGridCard` | Responsive card grid |
| `DataGridChat` | Message timeline that loads older items at the top and sticks to the bottom |
| `DataGridAgentChat` | Agent event stream: messages, tool calls, results, artifacts, status |
| `GridKitAutoTable` | A table from `GridKitTablePayload` JSON, e.g. model output |
| `GridKitTable` | A table from a query definition and your `executor` function |

Every view's name starts with `DataGrid`, including the list, card and chat views. For a layout none
of these covers,
`useGridKitView` and `GridKitShell` give you the same data layer
([custom views](docs/guides/custom-views.md)).

Table features: column filters (text, select, multi-select, number, date, date-time, custom), global
search, sorting, pagination, column resizing, pinning, reordering and visibility, row selection, row
actions, inline editing, tree rows, grouping, master-detail rows, keyboard navigation, CSV export,
state persistence and icon overrides.

## Installation

```bash
npm install @loykin/gridkit
```

`react`, `react-dom`, `@tanstack/react-table` and `@tanstack/react-virtual` are peer dependencies:

```bash
npm install react react-dom @tanstack/react-table @tanstack/react-virtual
```

## Quick Start

```tsx
import { DataGrid, type DataGridColumnDef } from '@loykin/gridkit'
import '@loykin/gridkit/styles'

type User = {
  id: number
  name: string
  email: string
}

const columns: DataGridColumnDef<User>[] = [
  { accessorKey: 'id', header: 'ID' },
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'email', header: 'Email' },
]

const rows: User[] = [
  { id: 1, name: 'Ada Lovelace', email: 'ada@example.com' },
  { id: 2, name: 'Grace Hopper', email: 'grace@example.com' },
]

export function UsersGrid() {
  return <DataGrid data={rows} columns={columns} tableHeight={400} />
}
```

Import the stylesheet once, in your app entry point: `import '@loykin/gridkit/styles'`.

## Documentation

The guides are also in the npm package, under `node_modules/@loykin/gridkit/docs/`.

| Guide | Covers |
|---|---|
| [Columns](docs/guides/columns.md) | Column definitions, `meta` options, header groups, wrapping and truncation (`CellText`), pinning |
| [Table features](docs/guides/table.md) | Pagination, toolbar controls, selection, tree rows, grouping, icon overrides, `tableOptions` |
| [Views](docs/guides/views.md) | `DataGridInfinity`, `DataGridDrag`, `DataGridList`, `DataGridCard`, `DataGridChat`, `DataGridAgentChat` |
| [Custom views](docs/guides/custom-views.md) | Your own layout on the shared data layer (`useGridKitView`, `GridKitShell`) |
| [Data](docs/guides/data.md) | Backend query mode, server-side sorting/filtering/pagination, DataStore real-time updates |
| [AI tables](docs/guides/ai-tables.md) | `GridKitAutoTable`, `GridKitTable`, `inferTablePayload` |
| [Layout and performance](docs/guides/layout.md) | Fixed height, `fillContainer`, `fillParent`, virtualization, current limits |
| [Theming](docs/guides/theming.md) | CSS variables, MUI/shadcn adapters, `classNames` and `styles` slots |
| [Props reference](docs/reference/props.md) | Every prop of `DataGrid` and its variants |
| [Migration](docs/migration/) | Upgrade notes per release |

Contributing: [AGENTS.md](AGENTS.md) and [docs/README.md](docs/README.md).

## License

MIT
