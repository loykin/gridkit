# 0005. Resolve rendered column widths in the table layout

- Status: Accepted
- Date: 2026-12-30

## Context

The last centre cell used an automatic flex width. With clipped overflow its intrinsic minimum
could exceed its column size. The header stretched independently and parent headers used base
sizes. A clip margin also added a pixel to the horizontal scroll range in Chromium.

## Decision

Use the body viewport's unrounded content width and TanStack base sizes to resolve each leaf's border box once per layout.
In `fill-last` any positive remainder goes to the last centre leaf. Measure before the first
paint and on resize. Keep the resulting dimensions local to the view. Clip default cell content
at the cell edge. Allow visible content to cross neighbouring cells up to the horizontal
table edge. Use `overflow-x: clip` there to keep the body as the nearest scroll container.
Only grow an auto-sized column when the measured content exceeds the cell interior.

## Alternatives considered

A minimum width on flex cells still leaves the header, group spans and rows to distribute space
independently. Forcing hidden overflow would couple sizing to clipping and affect visible overflow.

## Consequences

All row kinds and header spans share dimensions. A viewport change requires a layout render.
The extra width never enters measured or persisted sizing. The pin matrix checks the scroll
range against declared fixture widths and compares both offsets for all overflow policies.

## Amendment: a resize changes one column (2026-12-31)

Flex columns used to share what a resized column left. Widening one column shrank all the others
and the table never scrolled, so a reader could not make room for one column without losing
another. Flex widths are now computed from the columns' own widths, as if nothing had been resized;
`useColumnSizing` lays the user's widths over them. Refitting only the columns after the resized one,
or growing the others when a column narrows, would still move columns the user did not touch.
