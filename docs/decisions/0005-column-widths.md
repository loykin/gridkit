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
