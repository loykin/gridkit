# GridKit agent guide

`@loykin/gridkit` is a React data view toolkit on TanStack Table: one data layer drives table, list,
card, chat and custom views. It renders the markup of each view. Every view's name starts with
`DataGrid`, including the list, card and chat views.

This file only points into `docs/`; rules live there. [docs/README.md](docs/README.md) explains the
layout and where new text belongs.

| Before you… | Read |
|---|---|
| Decide where a change belongs, or touch more than one file under `src/` | [docs/architecture.md](docs/architecture.md) |
| Commit | Follow the checklist in [docs/playbooks/development.md](docs/playbooks/development.md#before-every-commit). Verify each item individually. Never bulk-check boxes or bypass hooks. |
| Start any change, run the playground or build | [docs/playbooks/development.md](docs/playbooks/development.md) |
| Change CSS, or any inline position, `z-index` or width | [docs/playbooks/styling.md](docs/playbooks/styling.md) |
| Add or change an export, prop, `meta` option, icon or label slot | [docs/playbooks/public-api.md](docs/playbooks/public-api.md) |
| Add tests, call a change done, or debug CI | [docs/playbooks/testing.md](docs/playbooks/testing.md) |
| Reverse or work around a past choice (e.g. split pinned regions, rename exports) | [docs/decisions/](docs/decisions/) |
| Design a change that crosses layers or changes the DOM contract | [docs/design/README.md](docs/design/README.md) |
| Change user-visible behaviour | the matching section of [README.md](README.md) (the user manual), same commit |

Working notes (plans, reports, scratch) go in `.working/` (gitignored), never in `docs/` or the repo
root.
