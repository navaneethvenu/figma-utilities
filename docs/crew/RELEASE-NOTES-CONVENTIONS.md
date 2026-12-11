# Release notes conventions (Hotkey)

Navaneeth's rules, taken from his own messages (2026-11-24 to 2026-12-09). The Hotkey Copy bot drafts. He confirms in chat. Format example: `releases/v27-published-notes.md`.

## Shape
- Title line: "Version NN (Hotkey X.Y.Z "Name")". The name is his call. Never invent one as final.
- Open with one or two plain sentences that sell the benefit to a new user. Name the problem it solves, like retyping a whole past command to change one value. Do not overdo it into a wall of friendly text.
- Then groups by area (Command box, Search, Arrange, ...). Keep commands grouped by area. Inside a group, label each bullet New, Improved, Fixed or Changed. Do not lose the grouping because there is a new item.
- Bullets, not paragraphs. It must be easy to scan.
- Fixes go in their own short group.

## Language
- Plain words users say out loud. Friendly but correct. Not stoic, not marketing.
- No dashes in public text. No "already there" or similar. Do not state the obvious (how to open the plugin).
- A line he cannot parse gets rewritten or dropped. A feature that is hard to grasp gets one concrete example (like "r10" or "tr: -h12").
- Do not repeat things between lines.
- Flag any doubtful name or term for Navaneeth. Do not decide it.

## Correctness
- Check every claim against the LAST PUBLISHED version, not an older one. If it existed before and got better, mark it Improved, not New (V24 caught "horizontal-only swaps" listed as new; V26 draft was caught comparing to V24).
- Public claims must match `FEATURES.md` and committed source and executed tests. Label mocked, source-only and native facts separately in internal notes.
- Never claim removal of a public feature. A release must not remove public commands (see the gate in the runbook).
- Hard cuts show a one-line "X is now Y" error. Mention a breaking case in notes with the new spelling.

Provenance: the Luna release-notes skill from the Paseo Hotkey Releases workspace was not found on the Mac on 2026-12-09. This file is rebuilt from his own messages (hotkey-release-model and hotkey-figma-publish records), and is the reference now.

## Sources he used (research behind the style)
Common Changelog and Keep a Changelog (labels), dev.to, uxdesign.cc, ProductPlan and Featurebase release note examples, a 1Password Reddit thread, r/opensource, and a conference talk on release notes. Takeaways he accepted: group by what changed, lead with the benefit, keep it correct and friendly, avoid noise.

## Release B (Version 28, Hotkey 5.0.0 "Cleaner Commands", name is his call)
Open draft line for Fixed (proposed, not yet confirmed): "The command box no longer shows a stray ... before a command that has an origin typed with it (like tr: -h12)." Notes are drafted from `FEATURES.md` and the diff against v27 (13 source files differ). Smoke list lives with Heath's task.
