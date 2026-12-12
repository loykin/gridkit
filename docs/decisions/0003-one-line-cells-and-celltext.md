# 0003. Cells stay on one line; only the default renderer wraps text in `CellText`

- Status: Accepted
- Date: 2026-12-12

## Context

`meta.wrap` documents one line with an ellipsis as the default, but cells had wrapped since `3a97da4`
dropped the `nowrap` rule. Restoring it raised a second problem: a table cell is a flex container, and
a flex container's direct text cannot show an ellipsis (verified in Chromium and WebKit); the text needs
its own block box.

## Decision

- `.gridkit-cell` is `white-space: nowrap`; `meta.wrap: true` is the only way to wrap.
- The default cell renderer (`defaultCell`, set through `ColumnFlexFeature.getDefaultColumnDef`) wraps
  the value in `CellText` (`span.gridkit-cell-text`), which truncates with an ellipsis.
- Custom `cell` renderers are not wrapped. They stay on one line and are clipped at the cell edge;
  `CellText` is exported for those that want an ellipsis.

## Alternatives considered

- **CSS only:** clips without an ellipsis, so it does not meet the documented behaviour.
- **Wrap every cell's content:** changes the DOM of custom renderers, breaking `width: 100%` children
  and vertical alignment in user cells.
- **Make the cell a block box (AG Grid's approach):** loses flex alignment (`meta.align`, vertical
  centring) for every cell.
- **Call the renderer and wrap string results:** would run user renderers as plain functions instead of
  components, breaking hook semantics when a renderer changes.

## Consequences

- Columns that relied on the accidental wrapping need `meta: { wrap: true }`.
- A custom renderer returning a bare string is clipped without an ellipsis unless it uses `CellText`.
