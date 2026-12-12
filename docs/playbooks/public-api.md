# Public API and extension points

> Read this when: adding or changing an export, a prop, a `meta` option, an icon or label slot, or a
> UI adapter.
> Parent: [architecture.md](../architecture.md)

- **Do** export public API only from `src/index.ts` (and `src/adapters/*` for adapters). Anything not
  exported there is internal and may change without a major version.
- **Don't** rename or remove an exported name in a minor release; renames wait for a major version
  ([decisions/0004](../decisions/0004-keep-public-names.md)).
- **Do** add a new `meta` option to the `ColumnMeta` augmentation of the feature that implements it
  (`src/core/engine/tanstack/*Feature.ts`), with a doc comment stating the default.
- **Do** add a new icon slot to `DataGridIcons` in `src/types.ts` and to `defaultIcons` in
  `src/core/IconsContext.tsx`.
- **Do** put new user-visible text in `src/core/LabelsContext.tsx` as a label, so apps can translate it.
- **Do** keep the View SDK contract (`useGridKitView`, `GridKitShell`, `useGridKitRovingFocus`) stable;
  `useDataGridBase` and internal view prop types are not public.
- **Do** update the matching section of `README.md` (the user manual and props reference) in the same change.
  A change visible to users who style or query the DOM gets a note in `docs/migration/`.

Check: `pnpm build && pnpm test:consumer` installs the packed package into a fresh app and type-checks
the public imports.
