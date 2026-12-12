# 0002. One row element per data row; pinned columns are sticky segments

- Status: Accepted
- Date: 2026-12-12

## Context

From `4abf17b` (2026-05-21) the table view rendered left, centre and right column regions as three
independent bodies and headers. One logical row existed up to three times in the DOM, held together
only by scroll synchronisation, so every row-level feature had to opt in. Measured on that
implementation (Chromium and WebKit agree; Firefox shows the same pattern):

| Failure | Cases |
|---|---|
| Row heights diverge between regions (e.g. a wrapped centre cell misaligns a right-pinned button) | 396 |
| One data row produces three `role="row"` elements | 402 |
| Every column pinned in a fixed-height grid renders no rows | 36 |
| Visible cells cannot be hit | 39 |
| Empty message / group rows / detail rows rendered once per region | 7 / 6 / 3 |
| Hover covers part of a row; pinned resize breaks alignment | 3 / 3 |

The split was introduced because pinned *header* cells stopped sticking after `128d34e` positioned
header cells absolutely for header-group layout; an absolutely positioned element cannot be sticky.
Pinned body cells were never broken. Wrapping each side's absolutely positioned header cells in one
sticky container fixes the header (verified on `a83c704`).

## Decision

- One horizontal scroller (`.gridkit-body-scroll`). Each data row is one `role="row"` element whose cells
  sit in `[start][center][end]` segments; start and end are `position: sticky`. Header and filter rows
  use the same segments inside a separate header scroller whose `scrollLeft` mirrors the body.
- Full-width rows (empty, group, detail) render once; their content cell sticks to the visible area.
- When pinned columns leave less than `min(centre width, 64px)` of the viewport, both pinned segments
  stop sticking (header and body together) and scroll like other columns, so every column stays
  reachable. Pinning state is not changed. The decision is held while a column resize is in progress.
- TS owns geometry and stacking, CSS owns paint ([playbooks/styling.md](../playbooks/styling.md)).

## Alternatives considered

- **Keep the split and synchronise more.** The set of things to synchronise is open-ended (height,
  expansion, drag, hover, focus, ARIA, future features); AG Grid makes it work with a per-row controller
  and separate full-width and overlay layers, which GridKit does not have.
- **Header inside the body scroller.** Rejected: the scrollbar track overlapped the header (`f4f1924`),
  and the `fillContainer` height calculation measures the header separately.
- **Unpin columns that do not fit (AG Grid's approach).** Rejected: it changes user state; suspending
  sticky is reversible and invisible to state.

## Consequences

- Every pinning-caused failure above went to 0 on Chromium, WebKit and Firefox, with no regression in
  the invariants that already held.
- Chromium spends about 0.3 ms more per frame while pinned columns are present (Layerize: each rendered
  row's sticky segments are composited separately); unpinned grids and WebKit are unchanged. Removing
  shadows, z-index or stacking contexts did not reduce it, and `contain: layout paint` made it worse.
  One sticky element per side per row is the minimum for row-based DOM.
- The DOM changed for users who style or query it: [migration/sticky-pinning.md](../migration/sticky-pinning.md).
- Splitting a row into several row elements, or adding a scroller inside the body, is forbidden; the
  pin matrix gate fails on it.
