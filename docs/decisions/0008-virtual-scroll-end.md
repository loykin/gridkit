# 0008. Let the virtualizer alone write the scroll position

- Status: Accepted
- Date: 2026-12-30

## Context

A user at the end of a table, list or card view should stay there when its last rows are measured.
A user reading in the middle should keep the row they read. TanStack already corrects the scroll
position when rows above the reader change. An earlier version also wrote `scrollTop` from GridKit
and stored previous heights, loader heights and row keys to tell the two cases apart. When both
corrected the same change, a reader could be pulled to the end.

## Decision

Retain the estimation and spacing rules in [0007](0007-card-estimates.md). Replace its
end-of-scroll behaviour.

- TanStack is the only code that writes the vertical position in response to a measurement.
- `useRowVirtualizer` reads one fact from each scroll event: whether the element is within one
  pixel of its real end, including padding and the loader. It passes `anchorTo: 'end'` while that
  holds and `'start'` otherwise.
- A render that changes the row count, first key or last key uses `'start'`, so a sort or a new
  page never re-anchors by key.
- Native scroll anchoring is off on the active virtual viewport. Otherwise the browser corrects the
  same change again.

The shell supplies the available frame height. In fill mode a non-shrinking header and a shrinkable
body share it through flex layout. Switching scrollbar modes keeps the viewport node, so its
observers and the infinite scroll sentinel stay connected.

## Alternatives considered

Always using `anchorTo: 'end'` scrolls a newly opened view down when its estimates first fit, and
treats a reader just above the loader as being at the end. Writing the position in a layout effect
needs copies of the engine's state. Calling `scrollToEnd` after a clamped jump fixed Chromium but
not WebKit, and needed the previous extents again.

## Consequences

A single move that lands after a measurement but before its commit is clamped to the old extent. It
can stop short of the end when estimates are far below the real heights, and the user has to scroll
again. A close `estimateRowHeight` or `estimateCardHeight` keeps the difference small. The version
that wrote from GridKit had the same limit with real wheel input. Do not fix it with a second
writer or stored extents.

Measured sizes need stable row identities, including the members of each card band. Scrollbars
move the viewport on input only.
