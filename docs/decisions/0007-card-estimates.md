# 0007. Use estimated heights only for unmeasured bands

- Status: Superseded by 0008 for end-of-scroll behaviour
- Date: 2026-12-30

## Context

A minimum based on the estimate made the measured height depend on the initial
guess. A 48px card with a 96px estimate occupied 96px even with zero spacing.
Checking only for overlap missed excess space.

## Decision

Retain the measured window and observer boundaries in [0006](0006-virtual-window.md).
Replace its minimum band height rule. The tallest mounted card sets the band height.
Include the configured vertical gap in the measured border box before the next
band, including at the edge of a mounted window. Omit it after the last band.
Pass the estimate only to the virtualizer.

## Alternatives considered

Using the estimate as spacing made the gap vary with the content. Adding an
unmeasured margin would shift rows without updating scroll geometry.

## Consequences

A shorter band can shrink the total extent. A taller one can extend it.
When a size estimate is far below actual height, scrolling to the previous
end can reveal more scrollable content. Keep the normal reading position
when content grows. Do not force a jump to the new end.
