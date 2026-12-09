# Figma Release Tracker

- Latest version: 27
- Published on: 2026-12-09
- Published source: `44984eda4f0d38246448531e278348ab3199dc6a`
- Figma plugin ID: `1504713278524433842`
- Publisher: werb.co, with Navaneeth Venu retained as contributor
- Publication: published live on 2026-12-09 ~16:33 IST (Figma showed "And you're live!"; Community page shows Version 27).
- Rollback source: Version 26, exact source `7f57b1b422383f401d27a2262e02a174a94f71d3` (tag `v26`). Rollback requires publishing another Figma version.

## Version 27

- Published on: 2026-12-09 (~16:33 IST)
- Published source: `44984eda4f0d38246448531e278348ab3199dc6a` (tag `v27`, branch `box-release`, "Revert \"feat: x/y/xy accept percent of parent and origin placement...\"")
- Hotkey version: **4.1.0** "Faster Command Box" (tag `hotkey/4.1.0`).
- Command box release only: empty box hint and Enter to rerun, Enter closes / Shift+Enter keeps open, steadier history editing, focus and default list on open, clearer errors, plain-word example search, wrap grid fix. No commands added, renamed or removed. Commands release ships next as Version 28 / Hotkey 5.0.0 from dev.
- Built from `box-release` (dev with the command commits reverted). Native smoke on this build passed; build diffed against v26 (differs); 17 of 17 checks passed.
- Release notes confirmed in chat before the publish click; he said "I confirm, go to publish" (16:28 IST) and "go" (16:30 IST). Exact notes: `releases/v27-published-notes.md`.

## Version 26

- Published on: 2026-12-02 (~19:17 IST)
- Published source: `7f57b1b422383f401d27a2262e02a174a94f71d3` (tag `v26`, "test(arrange): fix the tidy test expectation, equal gaps put B at 90")
- Hotkey version: **4.0.0** "Improved Command Box".
- Command box with editable history, single-layer align, tidy up, rename `$n`, cross-frame swapx/swapy. No commands renamed or removed.
- Release notes confirmed in chat before the publish click; published on his go ("working go ahead", 18:35 IST). Figma showed the listing live with 123 users and 2 likes at publish.

## Version 25

- Published on: 2026-12-01 (~15:03 IST)
- Published source: `0976f70459d6518977d74a891bedc2223b5487fd` (tag `v25`, "feat(selection): rename sets exact name on every layer, numbers only with $n")
- Hotkey version: not recorded (map gap).
- Ten layer commands: sela, group, ungroup, lock, unlock, hide, show, rename, frame, alf.
- Native smoke test passed 11 of 11 on the release build before publish, through a throwaway dev entry that left the real Hotkey entry untouched.

## Version 24

- Published on: 2026-12-01
- Published source: `e58d50a93461ad4d7f71ed5fe73b559f383d2bda` (tag `v24`, "release: reconcile main with published Figma Version 24")
- Executable commands: 126 to 183 (gate audit `review-work/public-release-gate.md`).
- Version 24 command families integrated; swap fixed for grid auto-layout children; text restoration and rollback made safe; search gate added for exact command names.
- Hotkey version: **3.3.0** (see the version map below).

## Version 23: Better command suggestions

- Exact commands and valid values rank ahead of looser matches.
- Find commands by typing their names as well as their shortcuts.
- Get suggestions for the next command when building a chain.
- More consistent handling of ranges, cumulative changes and units in command values.
- Hotkey version: **3.2.0**.

Scope: published V22 plus engine and suggestion fixes only. Same 126 executable actions; no new actions or richer dev features. Source scope check passed. Representative live scratch smoke covered plain ranges, cumulative increments and negative rotation. Automated source checks and mocked Figma checks are not full native-Figma coverage.

## Version 22

- Published on: 2026-11-24
- Published grammar source: `00175343bf1ce613d4b2847f7d76835fe5bff637`
- Main reconciliation: `e99d5bd336ac68ce9837e983253aae2a697714aa`
- Scope: grammar-only release. Later feature work remained on dev.
- Hotkey version: **3.1.0**.

This ledger is release metadata. The published-source commit above identifies the exact plugin source; subsequent ledger-only commits do not change the plugin build.

## Hotkey version map

Approved by Navaneeth on 2026-12-02 (voice note: "This seems right"). Hotkey versions follow semver from this map. Figma versions are Figma's own counter: one per publish click, including republishes of identical code.

| Figma | Published | Hotkey | Name | What changed |
| --- | --- | --- | --- | --- |
| v1 | 2025-05-15 | 1.0.0 | | Launch: quick-actions keyboard entry, first command families |
| v2 | 2025-05-17 | 1.1.0 | | Filter/exclude commands, stroke align, custom suggestions |
| v3 | 2025-05-19 | 1.2.0 | | Count moved into commands |
| v4 | 2025-05-19 | 1.3.0 | | Swap objects |
| v5 | 2025-05-19 | 1.4.0 | | Fit to width |
| v6 | 2025-05-29 | 1.5.0 | | Swap in auto-layout children, fit-to-parent for groups |
| v7 | 2025-05-29 | 1.6.0 | | Fill command, complex inputs, better suggestions |
| v8 | 2025-06-03 | 1.7.0 | | Dock out to corners, negative numbers |
| v9 | 2025-06-03 | 1.7.1 | | Decimal input fix |
| v10 | 2025-06-05 | 2.0.0 | | Swap renamed to swap-position (first break); width/height increase-decrease |
| v11 | 2025-10-05 | 2.1.0 | | Move grammar simplified to +/-, position shortcuts, command grouping, group radii |
| v12 | 2025-10-05 | 2.1.1 | | Swap fixed for all cases |
| v13 | 2025-10-05 | 2.2.0 | | Autolayout-behaviour command |
| v14 | 2026-02-27 | 2.3.0 | | Scale width/height, wrap-in-frame, set position on all nodes |
| v15 | 2026-02-27 | 2.3.1 | | Cleanup batch, crash fixes, docs |
| v16 | 2026-02-27 | 2.3.2 | | Scale math, auto-layout and swap edge-case fixes, README |
| v17 | 2026-02-28 | 2.4.0 | | Text spacing, rotation, opacity, gap commands; stricter parser |
| v18 | 2026-03-01 | 3.0.0 | **Cascade** | ++ cumulative/sequential operators, decaying sequences, size deltas, origin tokens. First release of the generative-works line (vision doc, now in Notion) |
| v19 | 2026-03-01 | republish only | | No code change; see note below |
| v20 | 2026-03-01 | republish only | | No code change; see note below |
| v21 | 2026-03-01 | republish only | | No code change; see note below |
| v22 | 2026-11-24 | 3.1.0 | | Text styling and rewrite commands, search fixes, grammar ports |
| v23 | 2026-11-25 | 3.2.0 | | Suggestions release (see entry above) |
| v24 | 2026-12-01 | 3.3.0 | | 126 to 183 executables; swap-on-grid fixes; text safety; search gate |
| v25 | 2026-12-01 | not recorded | | Ten layer commands: sela, group, ungroup, lock, unlock, hide, show, rename, frame, alf. Tag `v25` on `0976f70` |
| v26 | 2026-12-02 | 4.0.0 | **Improved Command Box** | Command box with editable history, single-layer align, tidy up, rename `$n`, cross-frame swapx/swapy. No commands renamed or removed. Tag `v26` on `7f57b1b` |
| v27 | 2026-12-09 | 4.1.0 | **Faster Command Box** | Command box release: empty-box hint and Enter to rerun, Enter closes / Shift+Enter keeps open, steadier history editing, clearer errors, plain-word example search, wrap grid fix. No command changes. Tag `v27` on `44984ed`, tag `hotkey/4.1.0` |

Republish-only versions: Figma 19, 20 and 21 (all 2026-03-01) published byte-identical code. Each marker commit changed only this ledger's "Latest version" line. Figma assigns a new version number to every publish, so they exist as Figma versions but carry no Hotkey version.

Tag `v25` stays: Figma 25 was published on 2026-12-01 from `0976f70`.

## Publish guard

1. Before any Figma publish, diff the build against the last published tag. If the code is identical, stop and state what the publish is for.
2. A listing-only republish gets no Hotkey bump. Record one ledger line: "republish (listing only): what changed on the page".
3. Release notes are confirmed in chat before clicking Publish, so a wrong note never forces a republish.
4. The final page is reviewed before clicking Publish (standing rule).
5. The commit that records a publish must also bump the "Latest version" header above and add the version's section; a version-map row alone leaves the tracker stale (happened for Versions 25 and 26, fixed 2026-12-04).

## Tagging from the palette release

From Hotkey 4.0.0 "Palette" onward: tag `hotkey/X.Y.Z` (strict semver) alongside the Figma `vN` marker, and keep one ledger row per publish mapping both.
