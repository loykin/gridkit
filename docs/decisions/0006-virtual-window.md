# 0006. Measure virtual rows and position the window once

- Status: Superseded by 0007 for the card height minimum
- Date: 2026-12-30

## Context

A row resize updates the estimated total height. The table and custom scrollbars also observed
the element receiving that height. WebKit could not deliver the shallower resize in the same
observer cycle. List scrolling had the same dependency. Cards used fixed positions even when
content exceeded a band, and a flex parent could shrink the spacer.

## Decision

Use one vertical virtualizer contract for table rows including detail panels, list items and
card bands. Measure mounted units and keep them in normal flow inside a non-shrinking window.
Position its leading edge once. Read the scroll extent after a commit and on viewport resize.
Reserve content observation for intrinsic layouts. Only the body owns table scrollbars.

## Alternatives considered

Deferring row measurement left estimated offsets visible during rapid scrolling. Independent
absolute offsets also left gaps before the first measurement. Fixed sizes would prevent content
from expanding. Removing all observers would miss viewport changes and late growth in natural
content such as chat messages.

## Consequences

Estimates still influence the size of the scrollbar for unseen rows. A card band reserves at
least its configured height. A new virtual view must identify the element whose extent it
controls and include all content that can change the size of each measured unit.
