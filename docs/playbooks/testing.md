# Testing

> Read this when: choosing which test to add, running the checks before calling a change done, or
> debugging a CI failure.
> Parent: [architecture.md](../architecture.md)

## Before calling a change done

```bash
pnpm type-check
pnpm lint
pnpm test
pnpm test:e2e
```

Also run `pnpm test:pin-matrix --check 1` when the change touches table layout, pinning, scrolling,
row rendering or `index.css`, and `pnpm build && pnpm test:consumer` when it touches exports or
packaging.

## Documented options

Every option in the README (props, `meta` fields, component slots) has at least one test of its
behaviour, in the test file of its feature or, when it has none, in
`src/__tests__/DataGridDocumentedOptions.test.tsx`. When you add or change an option, add or update
that test in the same change. An option that only reaches the types and the README is a bug.

## Which layer tests what

| Suite | Command | Use for |
|---|---|---|
| Unit / integration (Vitest, jsdom) | `pnpm test` | Logic and rendered DOM structure: sorting, filters, header groups, state persistence, chat scroll logic, virtualization, the CSS guard. jsdom has no layout, so it cannot check positions |
| Browser E2E (`e2e/playground.test.mjs`) | `pnpm test:e2e` | Regressions jsdom cannot see: resize vs reorder, header alignment, fill-container height, popover clipping, persistence after reload, pinning, row actions, selection, editing, tree and detail expansion |
| Pin matrix (`e2e/pin-matrix.mjs`) | `pnpm test:pin-matrix` | Layout, pinned paint and resize delivery across 615 cases |
| Scroll benchmark (`e2e/pin-perf.mjs`) | `node e2e/pin-perf.mjs` | Frame time before and after a rendering change (numbers only, no pass/fail) |

`test:e2e` and `test:pin-matrix` each start the playground's Vite server; Vite locks the project, so
run them one after the other.

## Pin matrix

Drives the test-only harness `/__pin-matrix` (`playground/src/harness/PinMatrixHarness.tsx`) through
pin sets × table layouts × width modes × content wrapping, 20 features, a MUI theme, short tables
(three rows, so the fill row shows) and interactions
(keyboard, drag, resize, hover, detail expand), and checks invariants that hold for any implementation:

| Invariant | Checks |
|---|---|
| I0 | Rows render |
| I1 | Row bands align across all columns (static, after vertical scroll, with detail, after drop) |
| I2 | Header and body column edges match. Oversized cells also check both scroll offsets at the start, middle and end |
| I3/I4 | Horizontal scroll moves centre columns and keeps pinned ones (only while pinned columns fit) |
| I5 | Pinned cover is opaque; every visible cell is hittable |
| I6 | Empty message, group rows and detail rows render once |
| I7 | Empty message centred; group and detail rows span the visible width |
| I8 | Horizontal scroll range matches the excess column width. Compare the range for clip, hidden and visible overflow directly with declared fixture sizes |
| I9 | One `role="row"` per data row |
| I10 | Hover covers the whole row; keyboard focus scrolls into view; drag moves the whole row; pinned resize keeps alignment. The real `/infinity` demo loads two more pages and returns to the first row |
| I11 | Cells without `meta.wrap` stay on one line |
| I12 | Scrolled fully to its own side (no centre cell beneath), making a sticky segment transparent changes no pixel: it hides no row or grid paint |
| I13 | No case reports a ResizeObserver loop. Run `--filter infinite-scroll` on WebKit to exercise the first jump into unmeasured rows and a fetch that starts during a row measurement. |
| I14 | Run `--filter virtual-` for contiguous rows during fast table and list scrolling, card growth and shrinkage, zero and explicit gaps, no trailing gap, thumb size and access to the final card band in fill mode |
| I15 | Run `--filter interactions/end-` for table, list and card. Check first paint, middle position, one jump to the end, equivalent data refresh, viewport resize followed by growth, the same visible row coordinate during concurrent growth above and below the reader, moving up, append, reversing order and jumping straight after rapid scroll. Repeat reaching and leaving the end with real wheel input, and reach it by dragging the thumb. The thumb is at least 18px, meets both track ends and centres on a track click. Switch list and card scrollbars, resize and verify viewport identity, card column count and next-page delivery. |

Options: `--browser chromium|webkit|firefox`, `--filter <substring of case id>`, `--only
core|features|short|interactions`, `--concurrency 4`, `--shard i/n`, `--out <file>` (default
`test-results/pin-matrix.<browser>.json`), `--check 1`.

`--check 1` is the gate: it exits 1 if any invariant fails, a case errors, or the matrix (or the shard's
share of it) is incomplete. CI runs it per browser in two shards (`.github/workflows/ci.yml`, job
`pin-matrix`).

A new invariant must fail on code that has the bug. Check it by reverting the fix locally and running
the matrix with `--filter`.

**Firefox on macOS.** Playwright's Firefox cannot create a profile on macOS 27. Run it from the official
image instead:

```bash
docker run -d --rm --name pw --init --ipc=host -p 127.0.0.1:3000:3000 mcr.microsoft.com/playwright:v1.65.2-noble \
  /bin/sh -c "npx -y playwright@1.65.2 run-server --port 3000 --host 0.0.0.0"
pnpm test:pin-matrix --browser firefox --connect ws://127.0.0.1:3000/ --check 1
```

## Scroll benchmark

`node e2e/pin-perf.mjs [--browser chromium|webkit] [--rows 10000] [--runs 3] [--uncapped 1]` scrolls
the harness one step per frame and records frame intervals. Compare production builds: development
builds inflate React element creation. Run before and after from two checkouts, alternating, with the
same browser.
