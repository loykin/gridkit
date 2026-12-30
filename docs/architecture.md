# Architecture

> Read this when: deciding where a change belongs, or before changing more than one file under `src/`.

One data layer (TanStack Table state, the DataStore, backend queries) feeds several views: table,
list, card, chat, agent chat, and custom views built on the same hook. GridKit renders the markup of
each view ([decisions/0001](decisions/0001-render-structure-not-headless.md)). Every view's name
starts with `DataGrid` because the project began as a table
([decisions/0004](decisions/0004-keep-public-names.md)).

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
[README: Custom views](../README.md#custom-views). `useDataGridBase` itself is internal.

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

`buildTableLayoutModel` (`src/core/table/layout/`) resolves leaf widths and segment-relative offsets
in `columnBoxes`, segment widths, total width, sticky behaviour and scroll padding. Body, loading,
fill and filter rows use those boxes directly. `buildHeaderLayoutPlan` combines them into header spans.
The body is the only horizontal scroll source. Its table clips horizontal paint at the full
table width, so visible content cannot extend the scroll range past the header. Auto sizing
records a content width only when it exceeds the available cell interior. This keeps a temporary
fill allocation out of the grow-only measurements. See [decision 0005](decisions/0005-column-widths.md).

The shell measures the available host space after padding, toolbar, gaps and footer.
The table consumes the resulting frame ceiling through a vertical flex layout. The
header keeps its natural height and the body shrinks to fit. Fixed column sizing
does not subscribe to container resizes for width distribution.

## Virtual rows and scroll extent

Table, list and card views choose when their viewport is bounded. They share
`useRowVirtualizer` for estimates, overscan and fractional border-box measurements.
A table row includes its detail panel. The unit in a list is one item and in a card view
it is a whole horizontal band. The virtualizer supplies the total height and leading offset.
The browser lays out mounted siblings in sequence.

`useScrollResize` reads viewport and scroll metrics after React commits and on viewport
resize into one snapshot per viewport. Beside virtual content it observes the viewport alone: row
measurement renders inside a ResizeObserver delivery, where a resized loader would be undelivered. `useScrollMetric` subscribes to a single value of it, and only
a change of that value renders the subscriber. The table layout reads the content width and whether
the body scrolls; only the tracks read the scroll height, which changes on almost every scroll step.
`CustomScrollbar` sizes its thumb in one expression with an 18px minimum. Its position, dragging and
track clicks use the rendered size.
Changing scrollbar mode keeps the viewport, sentinel and mounted rows in place.
CSS Grid resolves responsive tracks once, on the outer grid; virtual bands inherit them with
`subgrid`. The card view reads the resolved
track count on commits and viewport resize. It groups cards once for rendering and
measurement. Each band key includes the track count and ordered card IDs.
A direct content child marked `data-virtualized="true"` gets its height from the
virtualizer, so it is excluded from content observation. Natural content stays observed
across loading, empty and view changes. The table body owns both scrollbars. List, card
and chat use the shell track. The infinite scroll sentinel handles page requests independently.
The estimate never sets a minimum on mounted rows. A card band measures its tallest
card plus the vertical gap unless it is the last band. See [decision 0006](decisions/0006-virtual-window.md)
and [decision 0007](decisions/0007-card-estimates.md).

A row ID or list item key identifies a measurement. A multi-card band uses its
ordered member IDs. Keep these identities stable across sorting and filtering.
TanStack is the only writer of the vertical position after a measurement. `useRowVirtualizer` reads
whether the viewport is at its real end and selects the end or start anchor. The virtual viewport
disables browser scroll anchoring. The shell owns the scrollbar and the infinite scroll hook owns
the page request and loader. Neither decides whether to keep the viewport at the end.
See [decision 0008](decisions/0008-virtual-scroll-end.md).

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

`src/core/table` builds the standard table and imports the feature slices in `src/features/*` (sort indicators, filter controls, pinning and resize controls, row
action triggers, inline editing, selection, expansion, reordering). A slot or plugin model is not
needed yet; if the coupling starts to hurt, the candidates for injection are `DataGridBodyCell`
(editing, row actions), `DataGridFilterRow` (filter controls) and `DataGridHeaderCell` (sort, filter,
pinning, resize). Do it as an internal refactor first; a public extension API can come later if users
need one.

Keep `src/core/engine` backend-neutral, keep filter option and facet loading in `src/features/filters`,
and keep product or domain behaviour out of GridKit.
