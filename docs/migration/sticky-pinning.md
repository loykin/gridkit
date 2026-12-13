# Migration: sticky pinned columns

> Read this when: upgrading past the sticky-pinning release and your app styles or queries the grid's
> internal elements, or relied on cells wrapping without `meta.wrap`.

Pinned columns used to be rendered as three separate regions (left / center / right), each with its own
copy of every row. They are now one row per data row, with pinned columns held in place by
`position: sticky` inside a single horizontal scroller. Why:
[decision 0002](https://github.com/loykin/gridkit/blob/master/docs/decisions/0002-single-dom-rows-with-sticky-pinning.md).

**No prop or callback changes.** `enableColumnPinning`, `initialPinning`, `meta.pin`,
`onColumnPinningChange` and the column-pinning state behave as before. Only the rendered DOM changed,
so this note is for applications that style or query the grid's internal elements.

## Behaviour fixes you will see

- Rows keep one height across pinned and unpinned columns: a wrapping centre cell no longer leaves
  pinned cells (for example a right-pinned action button) misaligned.
- The empty message, group rows and detail rows render once and stay in the visible area while
  scrolling horizontally. The empty message is centred in the visible body.
- With every column pinned in a fixed-height grid, rows now render (they rendered nothing before).
- Cells without `meta.wrap` stay on one line again, as documented (they had been wrapping since
  `3a97da4`). Default-rendered values truncate with an ellipsis; custom `cell` renderers are clipped at
  the cell edge, or truncate with an ellipsis when they wrap their text in the exported `CellText`.
  Columns that relied on the accidental wrapping need `meta: { wrap: true }`.
- Moving keyboard focus with the arrow keys scrolls horizontally so the focused cell is visible and
  not hidden under a pinned column (before, focus could move off-screen).
- If the pinned columns do not fit the viewport (they must leave `min(centre width, 64px)` of the
  centre visible), they temporarily stop sticking and scroll like other columns, so every column stays
  reachable. Pinning state is not changed and sticking resumes when the grid is wide enough. The
  decision is held while a column is being resized.
- The separator below the last row (when rows do not fill the grid) runs through pinned columns.
- `meta.cellOverflow: 'visible'` works as documented: content paints over the cells to its right and
  the rows below. Before, the next cell's background covered it. Pinned columns still cover it.
- Row hover covers the whole row, including the empty space after the last column.

## DOM changes

| Before | Now |
|---|---|
| `.gridkit-region-grid`, `.gridkit-body-regions` | removed |
| `.gridkit-region`, `.gridkit-region--left`, `--center`, `--right` | removed |
| one `.gridkit-body-scroll` per region (pinned ones also `.gridkit-body-scroll--pinned`) | one `.gridkit-body-scroll` for the whole body |
| one header row per region | one header row; its scroller is `.gridkit-header-scroll` |
| a data row split across three `role="row"` elements | one `role="row"` per data row |
| cells as direct children of `.gridkit-row` | cells inside segment wrappers: `.gridkit-row > [data-segment="start" \| "center" \| "end"] > .gridkit-cell` (wrappers are `role="presentation"`) |
| group row: label cell plus a spacer cell | group row: one cell |
| header label: unstyled `span` with inline ellipsis styles | `span.gridkit-header-cell-label` (styles in CSS) |
| default-rendered cell value as a bare text node | `span.gridkit-cell-text` inside `.gridkit-cell` (custom `cell` renderers are not wrapped) |

Unchanged: `.gridkit-cell`, `.gridkit-header-cell`, `data-col-id`, `data-pinned="left" | "right"`,
`data-pinned-edge`, `.gridkit-detail-row`, `.gridkit-group-row`, `.gridkit-empty`.

Header and filter rows use the same `[data-segment]` wrappers. A pinned segment that is currently
sticking also carries `data-sticky="true"`.

## Updating custom CSS

| If you targeted | Use |
|---|---|
| `.gridkit-region--left` / `--right` (edge shadow, background) | `.gridkit-row > [data-segment="start"][data-sticky]` / `[data-segment="end"][data-sticky]`, and `.gridkit-header [data-segment="start"][data-sticky]` for the header |
| `.gridkit-row > .gridkit-cell` | `.gridkit-row .gridkit-cell` |
| `.gridkit-region--center .gridkit-body-scroll` (scripts reading `scrollLeft`/`scrollTop`) | `.gridkit-body-scroll` |
| `z-index` on `.gridkit-resize-handle` or `.gridkit-scrollbar-track` | these layers are now set inline from `GRID_Z` (`src/core/stacking.ts`); a stylesheet rule no longer applies without `!important` |

Geometry (position, offsets, widths, flex) and stacking (z-index) are set by the grid in TypeScript;
stylesheets should only paint (colours, borders, shadows, padding, typography). Overriding geometry from
CSS fights inline styles and is not supported.

The row paints its own background and cells are transparent. To colour rows, style `.gridkit-row`
(or `classNames.row` / `styles.row`), not `.gridkit-cell`. Pinned segments are opaque so centre cells
can scroll beneath them: they paint `var(--gridkit-background)` with the grid's hover tint on top, not
a background you set on the row, so colour rows through `--gridkit-background` when columns are
pinned.
