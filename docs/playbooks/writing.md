# Writing docs

> Read this when: writing or editing anything in `README.md`, `docs/`, doc comments or commit messages.
> Parent: [../README.md](../README.md)

Write like the TanStack, zustand and date-fns docs: say what a thing is and does, show code, stop.

## Do

- State facts. "Sorting runs on the client unless `manualSorting` is set."
- Lead with the code example when there is one; explain only what the code does not show.
- Use the exact name of the prop, type or file.
- Say the limit when there is one ("`DataGridChat` is not virtualized").
- Vary sentence shape. A list of conditions can be bare noun phrases.
- Keep one idea per sentence and cut the sentence once it is said.
- Open the README with what GridKit is for and why someone would pick it: the screens it serves, the
  problem it removes, how the parts fit. Shortening must not drop that.

## Don't

- Recommend or compare other libraries, or append caveats and alternatives to an introduction. Real
  limits go in the "Current Limits" section as facts about GridKit.
- An em dash that adds a contrast or flourish: "adopt its colours — not fight them". Use a full stop.
  Dashes are fine as an empty table cell.
- The same opening in every bullet ("You want…", "You need…", "You are…").
- Bold for emphasis inside sentences. Bold is for a term being defined, or the lead of a
  do/don't rule.
- Marketing words: seamless, powerful, robust, effortless, blazing, first-class, out of the box,
  simply, just, easily.
- Claims wider than the code: "any design system", "all features", "fully accessible".
- "X, not Y" and "not only X but Y" constructions, and lists of three added for rhythm.
- A closing sentence that repeats what the section said.
- Rhetorical questions and second-person pep ("you'll love…").

## Check

Before committing doc changes, read them once looking only for the items above. A quick scan:

```bash
grep -nE ' — |\b(seamless|powerful|robust|effortless|out of the box|easily|simply)\b' README.md docs -r
```
