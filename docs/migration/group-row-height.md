# Group row height

> Read this when: a table uses row grouping, or sets `styles.row.minHeight`.

Group rows now follow `rowHeight` (or the UI adapter's row height), like data rows. They used to stay
34px high at any setting, so grouped tables with a taller `rowHeight` or an adapter get taller group
rows. Remove any height you added inside `renderGroupRow` to compensate. To keep the old height, set
`styles={{ groupRow: { minHeight: 34 } }}`.

Without `rowHeight` or an adapter, group rows stay 34px. On pages that do not set
`box-sizing: border-box` they become 35px, because the minimum now sits on the row that carries the
border.

The minimum height moved from `.gridkit-group-cell` to `.gridkit-group-row`. Update CSS that
overrides it, or use the new `classNames.groupRow` and `styles.groupRow` slots.

`styles.row.minHeight` now overrides `rowHeight`, as documented. It used to be ignored.
