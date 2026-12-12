# 0004. Keep the `DataGrid*` public names; rename only in a major version

- Status: Accepted
- Date: 2026-12-12

## Context

GridKit started as a table and became a data view toolkit ([0001](0001-render-structure-not-headless.md)).
Its public names still say "DataGrid" for non-table views (`DataGridList`, `DataGridCard`,
`DataGridChat`, `DataGridAgentChat`), table variants are separate components (`DataGridInfinity`,
`DataGridDrag`), and prefixes are mixed (`DataGrid*`, `GridKit*`, none). Known consumers import mostly
`DataGrid` and `DataGridColumnDef` (dozens of files per application).

## Decision

Keep every public name. Document what each name is (a table, a list view, a chat view) in
[architecture.md](../architecture.md) and the guides. Revisit naming only when a major version is planned
for other reasons.

## Alternatives considered

- **Rename to a view-based scheme (`TableView`, `ListView`, …) with deprecated aliases.** Every consumer
  has to migrate eventually, and two names for one thing confuse readers, including AI assistants,
  more than one imperfect name.

## Consequences

- Docs must say that the `DataGrid*` names include the list, card and chat views.
- New exports should still pick one consistent prefix; prefer `GridKit*` for cross-view pieces.
