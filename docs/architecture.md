# Architecture

> Read this when: deciding where a change belongs, or before changing more than one file under `src/`.

GridKit is a data view toolkit: one data layer (TanStack Table state, the DataStore and backend
queries) drives several interchangeable views (table, list, card, chat, agent chat, and custom views
built on the same hook). It renders structure; it is not headless
([decisions/0001](decisions/0001-render-structure-not-headless.md)). Public names still start with
`DataGrid` for historical reasons ([decisions/0004](decisions/0004-keep-public-names.md)).

## Layers

| Layer | Owns | Code |
|---|---|---|
| Data | Table state (sorting, filters, pagination, selection, pinning, sizing), row models, DataStore, backend query mode, state persistence | `src/core/engine/`, `src/core/hooks/useDataGridBase.ts`, `useDataGridCore.ts`, `useGridStatePersistence.ts` |
| View | How rows are laid out: table, list, card, chat | `src/core/views/`, `src/core/table/` (table view internals) |
| Shell | Toolbar, frame, scroll container, custom scrollbar, footer slots, error state | `src/core/GridKitShell.tsx`, `src/core/DataGridShell.tsx`, `src/core/controls/` |
| Features | Built-in table features: editing, expanding, export, filters, pinning UI, reordering, resizing, selection, sorting, row actions, column menu | `src/features/` |
| Theme | CSS variables, UI adapters (MUI, shadcn), icons, labels | `src/styles/index.css`, `src/adapters/`, `src/core/UIAdapterContext.tsx`, `IconsContext.tsx`, `LabelsContext.tsx` |

Every view component follows the same shape:

```
<View component> (src/DataGrid*.tsx)
  → useDataGridBase           data layer: table, rows, refs, queryState
  → GridKitShell              shell
      → <view renderer>       src/core/views/*
```

`useGridKitView` (`src/core/view-sdk/`) is the public face of `useDataGridBase` for custom views; see
[guides/custom-views.md](guides/custom-views.md). `useDataGridBase` itself is internal.

## Entry points

| File | Component |
|---|---|
| `src/DataGrid.tsx` | Table view |
| `src/DataGridInfinity.tsx` | Table view with infinite scroll |
| `src/DataGridDrag.tsx` | Table view with row drag (dnd-kit) |
| `src/DataGridCard.tsx`, `DataGridList.tsx`, `DataGridChat.tsx` | Card, list and chat views |
| `src/DataGridAgentChat.tsx` | Agent event stream, built on `DataGridChat` |
| `src/GridKitAutoTable.tsx` | Renders `GridKitTablePayload` (LLM JSON) as a `DataGrid` |
| `src/GridKitTable.tsx` | Query-driven table: `GridKitTableDef` + `executor`, fetches and renders |
| `src/index.ts` | Public API. Anything not exported here is internal |

Query-driven flow:

```
GridKitTableDef (template JSON)
  → prepare?(query, QueryParams) → executable query
  → executor(query) → raw rows
  → inferTablePayload(rows) → GridKitTablePayload
  → GridKitAutoTable → DataGrid
```

## Table view render tree

```
DataGrid
  → useDataGridBase → useDataGridCore (TanStack state)
  → DataGridShell → GridKitShell
      → DataGridTableView (src/core/views/DataGridTableView.tsx)
          → TableHeader (header scroller; scrollLeft mirrors the body)
              → DataGridHeaderLayout → DataGridHeaderCell
              → DataGridFilterRow
          → body scroller (.gridkit-body-scroll, the only scroller)
              → DataGridBody → DataGridBodyRow → RowSegments → DataGridBodyCell
```

Each data row is one `role="row"` element. Its cells sit in `[start][center][end]` segments
(`RowSegments.tsx`, `columnSegments.ts`); the start and end segments are `position: sticky`. Header and
filter rows use the same segments, and full-width rows (empty, group, detail) stick their content cell
to the visible area. Why: [decisions/0002](decisions/0002-single-dom-rows-with-sticky-pinning.md).
Layout rules: [playbooks/styling.md](playbooks/styling.md).

Layout values come from one model, `buildTableLayoutModel` (`src/core/table/layout/`): segment widths,
total width, whether pinned segments stick, scroll padding. Header cell positions come from
`buildHeaderLayoutPlan`.

## Types and extension points

- `DataGridBaseProps<T>`: top-level props; extends `TableViewConfig<T>` (view props spread through the
  render tree as `...viewConfig`).
- `DataGridColumnDef<T>`: column definition (TanStack `ColumnDef` plus GridKit `meta`).
- TanStack `ColumnMeta` and table APIs are augmented in `src/core/engine/tanstack/`:
  `ColumnFlexFeature.ts` (`flex`, `autoSize`, `align`, `wrap`, `cellOverflow`, default cell renderer),
  `ColumnFilterFeature.ts` (`filterType`), `RowActionsFeature.ts` (`actions`), `ColumnMenuFeature.ts`,
  `DataStoreFeature.ts` (`applyTransaction`, `getRowNodeById`).
- React contexts: `DetailRowContext` (master-detail), `EditingCellContext`, `RowDragContext`,
  `RowWrapperContext`.

## Coupling that is intentional

`src/core/table` is the built-in table composition layer, not a feature-free primitive. It imports the
feature slices in `src/features/*` (sort indicators, filter controls, pinning and resize controls, row
action triggers, inline editing, selection, expansion, reordering). A slot or plugin model is not
needed yet; if the coupling starts to hurt, the candidates for injection are `DataGridBodyCell`
(editing, row actions), `DataGridFilterRow` (filter controls) and `DataGridHeaderCell` (sort, filter,
pinning, resize). Start that as an internal refactor, not a public extension API.

Keep `src/core/engine` backend-neutral, keep filter option and facet loading in `src/features/filters`,
and keep product or domain behaviour out of GridKit.
