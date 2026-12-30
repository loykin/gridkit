# Styling and layout rules

> Read this when: changing `src/styles/index.css`, or any inline `style`, `z-index`, position or width
> in a component.
> Parent: [architecture.md](../architecture.md)

## TS owns geometry and stacking, CSS owns paint

- **Do** set `position`, offsets, `z-index`, and the width/flex of cells, segments and rows in TS.
  **Because** CSS rules and inline styles fought over precedence for months (z-index juggling,
  `!important` to beat inline styles) until one side owned each property.
- **Do** read final widths from `TableLayoutModel.columnBoxes` and use `colStyle` for row cells.
  A flex item with automatic width can grow with its content when clipping changes. The pin
  matrix checks oversized cells against declared widths (I8) and header edges (I2).
- **Do** keep CSS to paint: colour, background, border, shadow, typography, padding, clipping
  (`overflow`, `text-overflow`, `white-space`).
- **Don't** add `z-index` or `!important` to `index.css`. Take the layer from `GRID_Z` in
  `src/core/stacking.ts`; add a named entry there if none fits.
- **Don't** add position, offsets or sizing to grid-structure selectors (`.gridkit-container`,
  `-body*`, `-header*`, `-table`, `-row`, `-cell`, `-empty*`, `-fill-*`, `-detail-row`, `-group-*`,
  `-loading-cell*`, `[data-segment]`).

Check: `src/__tests__/cssLayoutGuard.test.ts` (part of `pnpm test`) fails on any such declaration
outside its allowlist. The allowlist can only shrink: the test also fails when an entry no longer
exists in the CSS.

## Virtual windows

Use `virtualWindow` in `src/core/hooks/useRowVirtualizer.ts` for the leading offset and
non-shrinking border-box height. Keep rows in normal flow so unmeasured siblings remain
adjacent. Mark the direct virtual content child for `useScrollResize` to avoid feedback
during row measurement. Check `VirtualScroll.test.tsx` and pin matrix I13 through I15.

## Pinned columns stay sticky

A pinned segment stays fixed only while all of these hold. Breaking one breaks pinning silently.

1. The segment itself is `position: sticky`, never `absolute` or `fixed` (its children may be).
2. No ancestor between the segment and `.gridkit-body-scroll` creates a scroll container.
   Keep `overflow-x: clip` and visible vertical overflow on `.gridkit-table` so visible content
   stops at the full table width. Using `hidden` here would capture sticky positioning.
   Leave the intervening rows and segment wrappers unclipped.
3. The row is as wide as the total column width.
4. The offset is `left: 0` (start) or `right: 0` (end).

- **Do** render row cells through `RowSegments` (`src/core/table/RowSegments.tsx`) for every body row
  kind, so pinned, loading and fill rows share one structure.
- **Do** paint row backgrounds (base colour, hover tint) on the row and keep cells transparent, so
  `cellOverflow: 'visible'` content can paint over its neighbours.
- **Do** keep pinned segments opaque (`var(--gridkit-background)` under the row tint): centre cells
  scroll beneath them. They also cover whatever the row or grid paints behind them (a background
  line, a translucent tint), so they must repaint it themselves over an opaque colour. A border on the
  row itself is not covered.
- **Don't** add a second scroller inside the body, or split a row into several `role="row"` elements
  ([decisions/0002](../decisions/0002-single-dom-rows-with-sticky-pinning.md)).

Check: the pin matrix (`pnpm test:pin-matrix --check 1`, see [testing.md](testing.md)) covers rules 1–4
across 615 cases, and invariant I12 catches paint a sticky segment hides.

## Cell content stays on one line

- **Do** rely on `.gridkit-cell { white-space: nowrap }`; `meta.wrap: true` is the only way to wrap.
- **Do** render text that should truncate inside `CellText` (`src/core/table/CellText.tsx`); the
  default cell renderer already does.
- **Don't** wrap custom cell renderers automatically
  ([decisions/0003](../decisions/0003-one-line-cells-and-celltext.md)).

Check: pin matrix invariant I11.

## Theme and state

- Theme values are `--gridkit-*` CSS custom properties; never hard-code colours.
- State styling uses `data-*` attributes (`data-pinned`, `data-sticky`, `data-segment`, `data-editing`,
  `data-focused`, `data-wrap`, `data-dragging`).
- All styles live in `src/styles/index.css`.
