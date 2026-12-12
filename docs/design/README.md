# Design proposals

> Read this when: a change crosses layers (data, view, shell, theme), changes the DOM structure or a
> public contract, or reverses a decision.

A proposal is a change request against the other docs, not a second source of truth. Write it before
the code, in `docs/design/<topic>.md`. When it is implemented, move its lasting content into
[architecture.md](../architecture.md), the [playbooks](../playbooks/) and a
[decision record](../decisions/), then delete the proposal in the same change. Measurements and working
notes go in `.working/`.

## Template

```markdown
# <Topic>

> Status: Proposed | Accepted | Rejected

## Problem
What is wrong or missing, with evidence (code path, failing case, user report).

## Non-goals

## Design
How it works end to end, and which layer owns each new piece of state.

## Docs changed
Which architecture sections, playbook rules and decisions change.

## Verification
Which tests or invariants prove it, and that they fail without the change.
```
