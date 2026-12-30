# Virtual row layout

> Read this when: you customize row positioning, card heights or table scrollbar selectors.

Table rows, list items and card bands now flow together inside one offset window. Remove
custom absolute positioning and per-row translations. Use `itemGap` for list spacing and
remove compensating margins. Virtual cards use `estimateCardHeight` only until each band
is measured. Set `--gridkit-card-gap` for vertical spacing (default `16px`, use
`0px` for adjacent bands). Remove any padding added to simulate that spacing.
For a minimum card height use `styles.card.minHeight` explicitly.

The table body owns its horizontal and vertical tracks. Target the tracks inside
`.gridkit-body-wrapper` if your selectors previously relied on the extra shell
`.gridkit-scroll-frame`. In `fillContainer` mode only the frame carries the height cap; the
`--gridkit-fill-table-max-height` variable and `.gridkit-container--fill` class are gone. List, card and chat views still use the shell scrollbar.

The scrollbar thumb is at least 18px long. It is placed with `top` and `height` (`left` and `width`
when horizontal) instead of two insets, so check any `scrollbar.thumbStyle` that sets these.

A view at its end stays there while its rows are measured. Set the height estimates close to the
real heights: with low estimates one fast jump can still stop short of the end. Appending a page still leaves the new content below.
The load-more element is absent when there is no next page or pending fetch.
Use explicit list padding or card styling for permanent bottom spacing.
Opt-in lists now also virtualize when only `maxTableHeight` bounds the viewport.

The card content slot now targets the same outer grid in both modes. The virtual
spacer is its child. Remove any duplicate horizontal spacing or padding previously
added to compensate for virtual cards. With responsive tracks this may reduce
the column count at a given width. Header cell styles now reach the header slot.
Keep column sizing in the column definition.
