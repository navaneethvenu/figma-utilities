# Repository agent instructions

Before orchestrating work in this repository, personally read the applicable `AGENTS.md` files and `FEATURES.md`. Delegated agents must follow the same instructions. This candidate branch is the only writable release workspace for the current round. Do not modify `main`, push, publish, or change user Figma designs.

## Product records

`FEATURES.md` is the canonical feature record. Read it before product work and update it in the same change when behavior or scope changes. Ground claims in committed source and executed tests. Label mocked, source-only, and native facts separately. Do not copy stale published-state or catalog claims from another branch.

## Candidate workflow

- Keep one writer per shared branch. Use separate disposable worktrees for experiments and native smoke packages.
- Worktree naming: any new git worktree of this repo must be named `figma-utils-<feature>` (for example `figma-utils-empty-palette`), so its path is recognisably Hotkey. Do not use random ids or generic names for the worktree folder. Existing worktrees stay where they are.
- Preserve in-flight changes. Stage only files belonging to the intended atomic commit.
- Review multi-file and user-facing changes independently, then inspect the actual commit and clean status.
- Use `yarn build`, `yarn tsc --noEmit --skipLibCheck`, and the focused harnesses relevant to changed behavior. Reuse the existing installed tooling. Do not install dependencies without explicit direction.
- Native Figma smoke must use a new private disposable file or browser-runner package, with owned fixture names and no user-content mutation. Record exact bundle hashes, console results, snapshots, and limitations.
- Native smoke does not prove palette or Hotkey dispatch unless that path is tested separately. Figma does not provide deterministic host insertion-failure injection; distinguish native preflight no-op evidence from mocked rollback coverage.

## Command design

Every new command must work for first-time and experienced users. Evaluate the action a user imagines, word proximity, typing effort, discoverability, learned habits, parser collisions, modifier behavior, and family-wide consistency. Prefer one generative naming rule over isolated abbreviations. Record migration and breaking-command effects in the feature record and release notes.

Naming choices are provisional until a whole-catalog audit is complete. Review origin prefixes, numeric operators, existing group prefixes, value-taking commands, text quoting, and learned command habits before implementation. Challenge each proposal with an independent review. Compatibility is one criterion; do not preserve a familiar token when it makes the complete language harder to learn. The final decision must use one coherent family rule, document breaking cases, and explain the user mental model.

The current working proposal uses the complete short alignment family `al`, `ac`, `ar`, `at`, `am`, and `ab`. Published V23 has no executable `al`, `alx`, or `aly`; those are unreleased dev-only Auto Layout apply commands. Do not introduce a one-off `left` alias. Text-taking commands use one discoverable family: `t:"..."` for whole-content set, `replace:"old"=>"new"` for first match, `replaceall:"old"=>"new"` for all matches, `append:"..."`, and `prepend:"..."`. Legacy text forms remain compatibility aliases when ported. Bare `inv` covers safe solid, gradient, and image fills, with explicit skip policy for mixed, variable-bound, style-backed, unsupported, or failed paints. Reconfirm all of these after the whole-catalog audit.

The rationale is mnemonic families, consistent grammar, and low migration cost. Background references for these principles are [Walker and Olson](https://doi.org/10.1145/57167.57201), [Nielsen Norman Group on UI copy](https://www.nngroup.com/articles/ui-copy/), [Smallstep on CLI command names](https://smallstep.com/blog/the-poetics-of-cli-command-names/), [Superhuman on command palettes](https://blog.superhuman.com/how-to-build-a-remarkable-command-palette/), and [Ferd on composable command language](https://ferd.ca/dev/vim-and-composability.html). These references inform design judgment only; do not claim quantitative findings unless the original source was inspected.

## Release boundaries

The published baseline is `main` at the verified release commit. `dev` is not published by default. Build one deliberate candidate batch, review it, run its tests, and prepare the complete final release page and notes for user review. Preparing the page is authorized; publishing, pushing, or moving `main` requires later approval. Never add `Co-Authored-By` trailers.

## Dormant quick-actions path

The legacy Set Property quick-actions code in `src/plugin/controller.ts` is dormant-by-manifest. The manifest intentionally ships only the Hotkey palette entry, but the `figma.parameters` suggestions handler, typed `figma.on('run')` branch, and their suggestions plumbing must never be removed. Agents without this context must leave that code alone. Re-enable it only by restoring the owner-approved Set Property parameterOnly manifest entry.

## Reporting

Report the exact branch, commit, changed files, commands and results, native evidence, unresolved risks, and remaining scope. Do not call a candidate release-ready from static checks alone. Keep the final release notes concise and state what was not verified.

## Figma dev plugin binding

Regular Figma and Figma Beta must load the Hotkey development build only from this folder (figma-utils). No agent or Paseo session may import its own Hotkey manifest into regular Figma or Beta, and nobody repoints or reloads the manifest. Run `python3 ~/.cache/instinct/hotkey-precheck.py` before any native smoke and after any Hotkey agent task. It must print only PASS.

## Crew pack

The Hotkey crew pack and the release runbook live in `docs/crew/` (start at `docs/crew/README.md`). The runbook must always let a person or the assistant run a release without bots.
