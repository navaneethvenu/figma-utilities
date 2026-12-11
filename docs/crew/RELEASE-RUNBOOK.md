# Hotkey release runbook

Written so a person or the assistant can run a release with no bots. Source: the Release A run (Figma Version 27, Hotkey 4.1.0, 2026-12-09) and the rules Navaneeth set on 2026-10-11 to 2026-12-09. Ledger of past releases: `releases/figma-release.md`.

## Model
- `main` = published state only. It moves only when a release publishes. Main is branch protected on GitHub: a PR is required, even for admins, no force pushes.
- `dev` = everyday work. Unreleased work lives here. The Figma dev plugin (regular Figma and Figma Beta) always loads the dev folder `figma-utils`. Never repoint it, never ask Navaneeth to reload a manifest. Nothing but dev is "ready": ready means it is in his dev folder.
- A release is one deliberate batch with a Figma version number, a Hotkey semver, notes, a ledger entry and a rollback point.
- Bundle fixes per round. Do not ship one release per fix.
- Hotkey semver: major = breaking or a big new layer, minor = new commands, patch = fixes. A publish with no code change gets no Hotkey number (log line only). Figma's own version counter is separate and counts every publish click.
- Never add `Co-Authored-By` trailers. Never force push. Push nothing without his word.

## Steps
1. Scope. Decide what is in the batch. If it must be a subset of dev, build it on a release branch cut from dev with the other commits reverted (Release A used `box-release`, dev with the command commits reverted). Record what is out.
2. Build and check. `yarn build`, `yarn tsc --noEmit --skipLibCheck`, and every `test:*` / `verify-*` script in `scripts/` that applies. `yarn build` runs the search and origin-percent gates first. Run the modifier plus percent gate (37 cases) on every build. Run `scripts/verify-public-release-gate.cjs`: compare against the last published tag (`v27` for this round), allow only the exact `v27 + x` migrations listed in the gate, and require every other published executable shortcut to remain. The gate also runs parser fixtures, rich-text split transaction checks, and the focused modifier-grammar harness. Any unexplained missing command or failed behavior check blocks the release.
3. Diff the build against the last published source (tag `vNN`). It must differ, and the differences must match the batch.
4. Native smoke in the real plugin in Figma desktop, when the Mac is idle (>= 300s) or he says it is free. Use the one authorised test file per Figma ("Hotkey test file" in Figma Beta, the Hotkey scratch pad in regular Figma). Never create new files. Undo with Cmd+Z. Record exact inputs and what showed.
5. Notes. Draft with the conventions in `RELEASE-NOTES-CONVENTIONS.md`. Check every line against the last published version. Send the notes to Navaneeth in chat as plain text. Edit until he confirms. No page previews or screenshots are needed (his rule since 2026-12-01).
6. His go. Publish only after he confirms the notes and says go. Without that, stop.
7. Publish in the Figma desktop app (regular Figma, not Beta), from an open Figma design file (a FigJam file shows no publish option): command search, tab "Plugins & widgets", filter "Development", Hotkey, publish. Same listing: owner stays him, team werb, nothing about the listing changes (team, collaborator, tags). Type the notes exactly as confirmed. Dia must be on the Personal profile if Figma sign-in is needed. Figma showed "And you're live!" on Release A and the Community page then showed the new version.
8. Verify live: Community page shows the new Version number.
9. Ledger: update `releases/figma-release.md` (latest version, date, published source commit, rollback source, scope, notes link), save the exact notes as `releases/vNN-published-notes.md`, add the version to the Hotkey version map. This ledger commit does not change the plugin build.
10. Tags and main: tag the published commit `vNN` and `hotkey/X.Y.Z`. Main is set to exactly the published tree. Because main is protected, do it with a PR (or lift the rule temporarily with his word). Push only with his word.
11. Optional: GitHub Release page, only if he asks.

## Rollback
Publish the previous version's source again (ledger lists the rollback source). Figma has no revert and no staged rollout.

## Rules that never change
- Delete nothing without approval. Do not edit Figma designs of his. Never connect his Figma to Codex or any remote MCP.
- No release without his explicit confirm of the notes.
- Bots draft and review. They never publish, merge, or touch main.
