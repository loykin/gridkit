# GridKit documentation

Each kind of document has one home. Put new text in the folder whose question it answers.

| Folder | Reader | Answers | Changes when |
|---|---|---|---|
| [`guides/`](guides/) | Users of the package | How do I build X with GridKit? | A user-visible behaviour or option changes (same change as the code) |
| [`reference/`](reference/) | Users of the package | What exactly does this prop accept? | A prop changes (same change as the code) |
| [`migration/`](migration/) | Users upgrading | What do I change when upgrading? | A release changes behaviour or the DOM contract |
| [`architecture.md`](architecture.md) | Contributors | Where does a change belong? Which layer owns what? | The structure or an owner changes |
| [`playbooks/`](playbooks/) | Contributors | Which rules must my change follow, and which check enforces them? | A rule is added, changed or removed |
| [`decisions/`](decisions/) | Contributors | What was decided, why, and what was given up? | Never edited after acceptance; superseded by a new record |
| [`design/`](design/) | Contributors | What change is proposed, and why? | A cross-layer change is designed; deleted once implemented |

`guides/`, `reference/` and `migration/` ship in the npm package (`files` in `package.json`), so a reader
of `node_modules/@loykin/gridkit/docs/` sees the docs of the installed version. Contributor docs do not
ship.

## Rules

1. **One home per fact.** If two documents would state the same thing, keep it in one and link to it.
   When they disagree, fix the document that is not the home.
2. **Every guide, playbook, migration note and proposal starts with `> Read this when:`** so a reader
   (person or AI assistant) can decide whether to open it. Playbooks also name their parent with
   `> Parent:`.
3. **Playbooks are rules:** "do / don't, because", with the code location that carries the rule and the
   test or lint that checks it.
4. **Decisions are records:** a choice between real alternatives that constrains later work. Do not
   edit an accepted one; supersede it.
5. **Docs describe the current code.** History lives in decision records and commit messages, not in
   guides or playbooks. Proposals are deleted once implemented.
6. **No working notes in the repository.** Plans, reports, measurements and scratch go in `.working/`
   (gitignored). Code and docs never link to it.
7. **English only.**
8. **Same change.** A change that alters documented behaviour or breaks a documented rule updates the
   document in the same commit.
