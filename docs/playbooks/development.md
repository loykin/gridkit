# Development

> Read this when: setting up, running the playground, or working on any change.
> Parent: [architecture.md](../architecture.md)

## Commands

```bash
pnpm dev           # library watch build + playground dev server
pnpm build         # type-check + lint + tsup + CSS build
pnpm build:js      # tsup only
pnpm build:css     # CSS only
pnpm type-check    # tsc --noEmit
pnpm lint          # eslint
pnpm test          # vitest
pnpm test:e2e      # browser E2E against the playground
pnpm test:pin-matrix
pnpm test:consumer # pack and install into a fresh consumer app
```

The monorepo has the library at the root, `playground/` (Vite dev server, also the E2E target) and
`examples/`.

## Before every commit

Run `pnpm hooks:install` once per clone to select the tracked Git hooks. Check for
existing custom hooks first because this replaces the local hooks path.

Stage the intended files, inspect `git diff --cached` and run `pnpm checklist`.
Review each item and change its box to `[x]` in the local checklist printed by
the command. Keep the generated text intact. A new HEAD or staged tree resets
the review. Running commit directly creates the same checklist and blocks until
it is complete. The hook consumes approval before the message editor opens,
so a cancelled commit requires another review. The boxes record a human or
agent assessment and do not run the checks themselves.

## Toolchain

`tsc` is TypeScript 7 (`typescript-native` alias). The `typescript` dependency aliases
`@typescript/typescript6`, because ESLint and declaration bundling still need the compiler API.

## Working rules

- Design before code when a change crosses layers or changes a contract: write a proposal in
  [docs/design/](../design/README.md).
- Fix a bug where its cause lives, not where it shows. When the cause is a wrong structure (state
  kept in two places, a value derived by hand that the owner already knows, history kept to decide
  what can be computed), replace that structure and remove the old path in the same change. Do not
  add a guard, special case or second code path on top of it. Before calling a fix done, look for
  the other symptoms of the same cause and cover them with one test that states the rule (for
  example an invariant over combinations) rather than one test per symptom.
- When a change replaces a structure, list what the old structure guaranteed without saying so (for
  example: while pinned columns were separate regions, nothing was ever beneath them) and turn each
  guarantee into a check before the change lands.
- A change that shows on screen (CSS, paint, position, size) is not done when it looks right in one
  browser and theme. It is done when the pin matrix (`--check 1`) passes on Chromium and WebKit and
  `pnpm test:e2e` passes; the matrix includes the MUI theme (translucent borders) and short tables.
- When code and its documentation disagree, the mismatch is a bug: find the intended behaviour (the
  docs, the original commit and comments, and how comparable libraries such as AG Grid or MUI Data
  Grid define the option) and make the code do it. Never resolve it by documenting what the code
  happens to do, and never keep two option values that behave the same.
- Comments only where the *why* is not obvious.
- Working notes (plans, reports, scratch) go in `.working/`, which is gitignored. Code and docs never
  link to it.
