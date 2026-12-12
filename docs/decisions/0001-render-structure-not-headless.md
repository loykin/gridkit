# 0001. Render the structure of data views; do not be headless

- Status: Accepted
- Date: 2026-12-12 (recording a choice made at the start of the project)

## Context

TanStack Table already provides a headless engine. Product screens built on it repeatedly rebuild the
same structure: headers, filter controls, pagination, scroll layout, loading and empty states, and
design-system styling. GridKit started as a table and grew list, card, chat and agent-chat views on
the same data layer.

## Decision

GridKit renders the structure of common data views and owns it. Users theme it (CSS variables, UI
adapters, `classNames`/`styles` slots) and replace parts through documented slots, custom cell
renderers and the View SDK (`useGridKitView`, `GridKitShell`), not by assembling primitives.

## Alternatives considered

- **Headless components:** maximum control, but every screen rebuilds the structure GridKit exists to
  provide; users who want that can use TanStack Table directly.
- **Spreadsheet grid (AG Grid, react-data-grid):** strong cell editing and data entry, but table-only;
  list, card and chat views would not share the data layer.

## Consequences

- The DOM structure is part of the contract for users who style or query it; changes to it need a
  migration note.
- Layout bugs are GridKit's to fix (it owns the structure), hence the layout invariant tests.
- Spreadsheet-style editing, copy/paste and heavy keyboard data entry stay out of scope.
