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

## Toolchain

`tsc` is TypeScript 7 (`typescript-native` alias). The `typescript` dependency aliases
`@typescript/typescript6`, because ESLint and declaration bundling still need the compiler API.

## Working rules

- Design before code when a change crosses layers or changes a contract: write a proposal in
  [docs/design/](../design/README.md).
- Comments only where the *why* is not obvious.
- Working notes (plans, reports, scratch) go in `.working/`, which is gitignored. Code and docs never
  link to it.
