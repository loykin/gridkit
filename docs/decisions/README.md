# Decisions

One file per decision that constrains later work, numbered in order and never renumbered. An accepted
decision is not rewritten: to change it, write a new one and mark the old one
`Superseded by NNNN`. Read the relevant record before reversing or working around a past choice.

| # | Decision | Status |
|---|---|---|
| [0001](0001-render-structure-not-headless.md) | Render the structure of data views; do not be headless | Accepted |
| [0002](0002-single-dom-rows-with-sticky-pinning.md) | One row element per data row; pinned columns are sticky segments | Accepted |
| [0003](0003-one-line-cells-and-celltext.md) | Cells stay on one line; only the default renderer wraps text in `CellText` | Accepted |
| [0004](0004-keep-public-names.md) | Keep the `DataGrid*` public names; rename only in a major version | Accepted |

## Template

```markdown
# NNNN. <Decision as a short sentence>

- Status: Proposed | Accepted | Superseded by NNNN
- Date: YYYY-MM-DD

## Context
What made a decision necessary.

## Decision
What we do, stated so it can be checked.

## Alternatives considered
What else was on the table and why it lost.

## Consequences
What gets easier, what gets harder, what is now forbidden.
```
