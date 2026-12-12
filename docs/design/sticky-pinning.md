# Design: single-DOM rows with sticky pinned segments

Pinned columns are rendered inside one horizontal scroller. Every data row is one `role="row"`
element whose cells sit in three segments, `[start][center][end]`, and the start and end segments are
`position: sticky`. User-facing changes: [../migration-sticky-pinning.md](../migration-sticky-pinning.md).

## 1. Why

From `4abf17b` (2026-05-21) until this change, the table view rendered the left, centre and right
column regions as three independent bodies and headers. One logical row existed up to three times in
the DOM, held together only by scroll synchronisation. Every row-level feature had to opt into that
synchronisation, and the ones that did not were broken. Measured on the split implementation:

- row heights diverged when any cell wrapped (the right-pinned button misalignment);
- one data row produced three `role="row"` elements;
- the empty message, group rows and detail rows rendered once per region;
- hover covered only part of a row;
- with every column pinned in a fixed-height grid, no rows rendered.

**Why the split was introduced, and why that reason no longer holds.** Pinning was originally sticky
(`7b832d4`). `128d34e` started positioning header cells with `position: absolute` (needed for the
`span` header-group layout). An absolutely positioned element cannot be sticky, so pinned *headers*
stopped sticking; pinned *body* cells still worked. The split followed. Measured on `a83c704`: wrapping
each side's absolutely positioned header cells in one sticky container fixes the header. The cells keep
their place at scrollLeft 0, 100 and 300. The failure was a broken sticky precondition, not a limit of
sticky.

**Structural argument.** With split regions, "these three elements are the same row" is maintained by
code, so the set of possible failures is open. With one row element, height, expansion, drag transform,
hover and ARIA are shared by construction. Horizontal pinning then depends only on the closed set of
sticky preconditions in §2.

## 2. Sticky preconditions

A pinned segment stays fixed only while all of these hold:

1. The segment itself is `position: sticky`, never `absolute`/`fixed` (its children may be).
2. No element between the segment and the scroller clips (`overflow` other than `visible`).
3. The row is as wide as the total column width.
4. The offset is `left: 0` (start) or `right: 0` (end).

Rules 1, 2 and 4 live in TS (`columnSegments.ts`) and are protected by the CSS guard (§5). The matrix
checks rule 3 (§6).

## 3. Structure

```
.gridkit-header
  .gridkit-header-scroll                 overflow hidden; scrollLeft mirrors the body
    header row / filter row              [start][center][end] segments; header cells are absolute inside their segment
.gridkit-body-wrapper
  .gridkit-body-scroll                   the only scroller (both axes)
    [role=table] width = total column width, min-width 100%
      [role=rowgroup]
        .gridkit-row                     one per data row
          [data-segment=start]           sticky, left 0
          [data-segment=center]          flex 1 0 auto
          [data-segment=end]             sticky, right 0
        .gridkit-detail-row / .gridkit-group-row / .gridkit-empty-row
          [role=gridcell]                sticky, left 0, width = scroller clientWidth
```

- Segment wrappers are `role="presentation"`, so assistive tech still sees `row > gridcell`. Empty
  start/end segments are not rendered.
- Loading rows and the fill row use the same segments. `RowSegments.tsx` renders them for every body
  row kind.
- `buildHeaderLayoutPlan` runs once over all columns. Each cell gets a `segment`, and its `left` is
  relative to that segment. Header groups that cross a pin boundary are split per segment. Only centre
  headers can be reordered.
- The header keeps its own container, with its `scrollLeft` mirrored from the body. A shared scroller
  was rejected because the scrollbar track would overlap the header (`f4f1924`) and the `fillContainer`
  height calculation measures the header separately.
- Full-width rows (empty, group, detail) span every column. Their content cell sticks to the visible
  area, so the empty message is centred in view and group and detail content stays visible while
  scrolling.

## 4. Pinned columns wider than the viewport

In `pinnedColumnsFit` (`buildTableLayoutModel.ts`):

- Pinned segments stick while `startW + endW + min(centerW, 64) <= scroller.clientWidth`.
- Otherwise both segments render non-sticky, in header and body together, and scroll like other
  columns, so every column stays reachable. Pinning state, `onColumnPinningChange` and persisted state
  are not touched. AG Grid differs here: it unpins columns.
- The decision is held while a column resize is in progress, so a column never jumps from under the
  pointer.
- Toggling sticky changes no box size, so the decision cannot oscillate.

## 5. Ownership: TS owns geometry and stacking, CSS owns paint

The history has repeated CSS/TS precedence fights: z-index juggling (`3581e33`, `52684d2`, `27770e8`,
`128d34e`, `4abf17b`, `a918d91`) and `!important` added to beat inline styles (`8f81ece`).

- **TS only:** `position`, offsets, `z-index`, and the width/flex of cells, segments and rows.
- **CSS only:** colour, background, border, shadow, typography, padding, clipping.
- **Stacking order** is defined only in `src/core/stacking.ts` (`GRID_Z`):

  | Layer | z-index |
  |---|---|
  | centre segment (header, filter and body rows) | 1 |
  | start/end segment | 2 |
  | header cell / dragged header cell (inside its segment) | 1 / 2 |
  | resize handle (inside its header cell) | 1 |
  | custom scrollbar tracks | 3 |
  | dragged / idle row (`DataGridDrag`) | 1 / 0 |
  | portalled popovers and menus | 50 |

- **The CSS guard** (`src/__tests__/cssLayoutGuard.test.ts`) fails the unit tests if it finds any of
  the following in `index.css` outside an allowlist of exact `(selector, property, value)` entries:
  - `z-index` or `!important`;
  - position, offsets or sizing on grid-structure selectors.

  It also fails when an allowlist entry no longer exists in the CSS, so the list can only shrink. It now
  has 14 entries: shell layout, the Card view's empty row, the `:focus-visible` layer (no inline
  equivalent) and theme overrides.
- **Pinned segments are opaque.** They paint `var(--gridkit-background)` under the row's translucent
  hover tint, because centre cells scroll beneath them.

## 6. Verification

**Invariant matrix.** `pnpm test:pin-matrix` runs `e2e/pin-matrix.mjs` against the test-only harness
`/__pin-matrix` (`playground/src/harness/PinMatrixHarness.tsx`). It covers 560 cases: pin sets × table
layouts × width modes × content wrapping, plus 17 features, a MUI theme and interactions. It checks
geometric invariants, so the same runner measured both implementations. Before/after results (same
runner and harness):

| Invariant | Split | Sticky |
|---|---|---|
| I0 rows rendered | 36 | 0 |
| I1 row bands aligned (static / after vertical scroll / with detail / after drop) | 396 / 270 / 3 / 3 | 0 |
| I9 one `role=row` per data row | 402 | 0 |
| I5 every visible cell is hittable | 39 | 0 |
| I6 empty / group / detail rendered once | 7 / 6 / 3 | 0 |
| I7 empty centred / group full-width / detail full-width (+ scrolled) | 10 / 8 / 2 + 4 | 0 |
| I10 hover covers row / pinned resize keeps alignment | 3 / 3 | 0 |
| I2 header–body edges, I3/I4 scroll motion, I5 opaque cover, I8 scroll range, I10 drag | 0 | 0 |
| I10 keyboard focus scrolled into view *(pre-existing)* | 4 | 4 |
| I11 `wrap: false` stays on one line *(pre-existing)* | 478 | 514 |

These are Chromium and WebKit numbers on macOS; the two engines give identical verdicts. Firefox on
Linux follows the same pattern (e.g. I1 326 → 0, I9 402 → 0, I0 36 → 0).

- The I11 increase is the 36 `pin=all` cases that rendered no rows before (I0). Their cells now
  render, so the old nowrap issue becomes visible there.
- I7 measures a full-width row by its content cell.
- I0 skips grouping, which starts collapsed.

**CI gate.** `pnpm test:pin-matrix --check 1` exits 1 if a gated invariant fails, a case errors, or the
matrix is incomplete. I10 keyboard and I11 are reported but not gated (pre-existing, and their counts
depend on fonts). The gate passes on the sticky code and fails on the split code. CI runs it for
Chromium and WebKit after `test:e2e`; the two cannot run in parallel because both start a Vite server.

**Firefox.** Playwright's Firefox 1.65.2 cannot create a profile on macOS 27
(`Could not find profile folder.`). Run it from the official image instead:

```bash
docker run -d --rm --name pw --init --ipc=host -p 127.0.0.1:3000:3000 mcr.microsoft.com/playwright:v1.65.2-noble \
  /bin/sh -c "npx -y playwright@1.65.2 run-server --port 3000 --host 0.0.0.0"
pnpm test:pin-matrix --browser firefox --connect ws://127.0.0.1:3000/ --check 1
```

## 7. Scroll performance

`e2e/pin-perf.mjs`: 10 000 rows, one scroll step per frame. Use production builds: development builds
inflate React element creation and add prop-diff logging.

- **WebKit** (60 Hz): before and after are identical in every scenario.
- **Chromium** (frame-rate cap off, production build), main-thread time per frame:

  | Scenario | Split | Sticky |
  |---|---|---|
  | no pinning, vertical scroll | 2.11–2.19 ms | 2.13–2.14 ms |
  | pinned left + right, vertical scroll | 2.82–2.91 ms | 3.13–3.24 ms |

  With pinned columns, script (−0.07 ms) and layout (−0.08 ms) get cheaper. Chromium's Layerize step,
  however, rises from 0.24 to 0.58 ms, because each rendered row's sticky segments are composited
  separately. Net cost: about +0.3 ms per frame, within a 16.7 ms frame. Frames over 20 ms did not
  increase at 60 Hz.
- **Variants tried** (none reduced Layerize):
  - no edge shadows;
  - no centre stacking context;
  - no z-index on pinned segments (0.71 ms);
  - `contain: layout paint` on rows (1.62 ms).

  The cost follows the number of sticky elements. One per side per row is the minimum for a row-based
  DOM.

## 8. Known gaps (pre-existing, tracked separately)

- **I11:** `meta.wrap: false` does not truncate. The fix is `white-space: nowrap; text-overflow:
  ellipsis` on cell content. It changes the visible default, so it needs its own release note.
- **I10 keyboard:** focus does not scroll horizontally. The scroller already gets `scroll-padding` for
  the pinned widths; it still needs `scrollIntoView({ inline: 'nearest' })` on focus.
