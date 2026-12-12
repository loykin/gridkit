# @loykin/gridkit

GridKit is a React data view library built on TanStack Table.

[npm package](https://www.npmjs.com/package/@loykin/gridkit)

TanStack Table gives you the engine. GridKit gives you the rendered UI: tables,
lists, cards, chat timelines, and agent event streams — all sharing the same
sorting, filtering, search, pagination, virtualization, backend query state,
and theming pipeline.

It is not headless. It owns the structure for common product data views so you
do not have to rebuild headers, filter controls, pagination, scroll layout,
loading states, empty states, and design-system styling for every screen. The
tradeoff is that you style the rendered structure rather than build it from
scratch. CSS variables handle most theming; `classNames` slots cover the rest.

---

## When to use

- You want TanStack Table's state model **without assembling the rendered UI** from primitives.
- You have an existing design system and need the grid to **adopt its colors and spacing** — not fight them.
- You need **more than a table** — list, card grid, or chat timeline with the same filtering and data pipeline.
- You are building admin tools, dashboards, resource browsers, datasource lists, product catalogs, or other data-heavy product screens.
- You are building an **LLM or AI agent UI** — GridKit ships a chat timeline view (`DataGridAgentChat`) and a structured-output table renderer (`GridKitAutoTable`) that turns AI-returned JSON directly into a sortable, filterable grid.

If you want full rendering control with zero default markup, use TanStack Table directly. GridKit is the layer above it.

If you need spreadsheet-style editing, copy/paste, and keyboard-heavy data
entry, a spreadsheet-focused grid such as `react-data-grid` may be a better fit.

---

---

## View variants

| Component | Output | Shared features |
|---|---|---|
| `DataGrid` | `<table>` with header, body, footer | All |
| `DataGridInfinity` | Same as `DataGrid` with infinite scroll | All |
| `DataGridDrag` | Same as `DataGrid` with row drag-reorder | All |
| `DataGridCard` | Responsive card grid | Filtering, sorting, infinite scroll |
| `DataGridList` | Custom item renderer in a list | Filtering, sorting, search, infinite scroll |
| `DataGridChat` | Message timeline (top-load, stick-to-bottom) | Filtering, sorting, search |
| `DataGridAgentChat` | Agent event stream (messages, tool calls, artifacts, status) | Filtering, sorting, search |
| `GridKitAutoTable` | Renders `GridKitTablePayload` JSON from an LLM directly as a DataGrid | Sorting, all DataGrid props |
| `GridKitTable` | Query-driven table: takes a `def` (JSON block) + `executor` (backend connector), fetches and renders automatically | Sorting, all DataGrid props |

All variants share the same column definition, DataStore, and filter/sort/search pipeline.

---

---

## Features

- **Virtualization** — only visible rows are rendered via `@tanstack/react-virtual`
- **Sorting** — client-side and server-side (manual)
- **Column Filters** — filter row or icon-mode with `text`, `select`, `multi-select`, `number` types
- **Global Search** — debounced toolbar search across configurable columns
- **Pagination** — flexible placement: `footer`, toolbar, or fully external via `onTableReady`
- **Infinite Scroll** — `DataGridInfinity` with IntersectionObserver-based next-page loading
- **Row Drag Reorder** — `DataGridDrag` for sortable rows via dnd-kit
- **Column Resizing** — drag-to-resize with `onChange` or `onEnd` policy
- **Column Pinning** — pin columns left or right
- **Column Visibility** — show/hide columns via toolbar dropdown
- **Row Selection** — checkbox selection with select-all support
- **Row Actions** — per-row action menu defined at column level
- **Row Expansion** — tree rows with collapsible sub-rows
- **DataStore** — map-based external store for high-frequency real-time updates
- **Server-Side Support** — sorting, filtering, and pagination all controllable externally
- **CSS Theming** — override `--gridkit-*` variables to match any design system
- **`classNames` Slots** — apply custom classes to any structural element (container, header, footer, row, cell, empty state, load-more)
- **Icon Overrides** — replace any built-in icon via the `icons` prop
- **Escape Hatch** — `tableOptions` passes advanced TanStack Table options safely

---

---

## Installation

```bash
npm install @loykin/gridkit
```

### Peer Dependencies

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

---

---

## Styles

Import the stylesheet once in your app entry point:

```ts
import '@loykin/gridkit/styles'
```

---

## Documentation

The guides ship inside the npm package (`node_modules/@loykin/gridkit/docs/`), so they always match
the installed version.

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

---

## License

MIT
