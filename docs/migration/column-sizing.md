# Migration: column sizing and row cursor

> Read this when: upgrading past the column-sizing release and you store column widths through
> `onColumnSizingChange` or `statePersistence`, use `columnSizingMode="fixed"` or `meta` width
> options, rely on the old flex widths, or use `onRowClick` / `rowCursor`.

No prop is renamed or removed. What changed is which widths are reported, how columns are sized, and
when rows show the pointer cursor.

## Filled columns and visible overflow

The last unpinned column in `fill-last` takes spare space without permanently increasing its
auto-sized width. Cell widths include padding and borders even in apps without a CSS reset.
Visible content can cross adjacent cells but stops at the table's horizontal edge. If controls
relied on scrolling beyond that edge, allocate their full width in the column or use a portal
for floating content. Keep the horizontal clip on `.gridkit-table` when customising styles.

## Stored widths

- `onColumnSizingChange` and `statePersistence` now carry only the widths the user set (a resize, or
  `columnSizing` passed in). They used to carry every column's width, computed flex and auto widths
  included, so a grid restored at another container width kept the old flex widths and overflowed
  or left a gap.
- Widths stored by an earlier version still contain those computed widths, and restoring them pins
  each flex column to its stored width. To let the columns follow flex again, drop the stored widths
  once (or call `table.resetColumnSizing()`); the next save holds only what the user sets.
- Resetting a column (`column.resetSize()`, `table.resetColumnSizing()`) now drops its stored width
  and the column follows flex or auto sizing again.

## Flex widths

- Flex columns fill the container in more cases: next to a narrow fixed column or the selection
  column, with `minSize`, `maxSize` or `meta.minWidth` on a flex column, with nested `accessorKey`
  ids or `accessorFn` columns, and with hidden columns. Bounds are resolved the way CSS flexbox
  resolves them. Grids that overflowed only because of these cases now fit, and some flex widths
  shift by a few pixels.
- Resizing a column never changes the other columns, during the drag, after it, or when the
  container changes later. A wider column makes the table scroll horizontally and a narrower one
  leaves space at the end. They used to be shared out again when the container changed.

## Column `meta` width options

- `meta.minWidth` and `meta.maxWidth` now bound every column, also fixed ones and also when the user
  resizes (they are the same as TanStack `minSize` and `maxSize`; with both set, the tighter wins).
  Before, `minWidth` bounded only flex columns, and `maxWidth` had no effect.
- `meta.autoSize` now works: the column grows to fit its rendered content, as
  `columnSizingMode="auto"` does for every column. It had no effect before. Flex columns ignore it.

## `columnSizingMode="fixed"`

- `'fixed'` now means every column renders at its `size`: `meta.flex` and `meta.autoSize` are
  ignored, and the row does not stretch to the container. Before, flex columns still shared the
  remaining width, so `'fixed'` behaved exactly like `'flex'`. To keep filling the container, use the
  default `'flex'`.

## Row cursor

- Rows, list items and cards now all show the pointer cursor when `onRowClick` is set. Before, the
  table did, but list and card views also required `rowCursor`. `rowCursor` now overrides the default
  either way: `false` hides the pointer on clickable rows, `true` shows it without `onRowClick`.

