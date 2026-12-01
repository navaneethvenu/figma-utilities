# Figma Release Tracker

- Latest version: 24
- Published on: 2026-12-01
- Published source: `1daf7dcefff853d3a7eb0bb36063d0cdd74ed097` (dev tip at publish; that tip commit is documentation-only and does not change the plugin build)
- Figma plugin ID: `1504713278524433842`
- Publisher: werb.co, with Navaneeth Venu retained as contributor
- Publication: owner approved by WhatsApp at 06:05 IST (quote-reply yes to the final-page montage); published through the Figma desktop wizard at 06:06 IST; Figma's success dialog observed; the rendered Community page was verified at 06:10 IST showing "Version 24 on December 1, 2026" with the approved notes verbatim.
- Rollback source: Version 23, `8e7706a984fb86043f3103044713dac772b63dce`. Rollback requires publishing another Figma version.

## Version 24

- Published notes: approved by the owner at 22:09 IST on 2026-11-30 and published verbatim; the exact final text is preserved in `releases/v24-published-notes.md` (verified byte-identical to the live Community page on 2026-12-01).
- Scope: text operations (split, set/append/prepend/replace, styling and case rewrites), node creation and `each(...)` loops, fill and stroke add/insert/delete/invert and `swapf`, Auto Layout fixed sizing (`afi`, `awfi`, `ahfi`), axis-restricted `swapx`/`swapy`, `reverse`/`rotate`, alignment and arrange commands, line-height handling with `lha`, and parser/search suggestion parity.
- 61 commands are new against the 126 published V23 action entries; the owner approved the new-command set before publish.
- Preparation-round writer drafts for this release live on this branch (`releases/v24*.md`); their "draft" and "unreleased" status lines describe the preparation round, not the published state.

## Version 23: Better command suggestions

- Published on: 2026-11-25
- Published source: `8e7706a984fb86043f3103044713dac772b63dce`
- Publication: user clicked Publish at about 11:04 IST. Figma success screen observed; user version-history photo confirmed Version 23 and notes at 11:21 IST.
- Exact commands and valid values rank ahead of looser matches.
- Find commands by typing their names as well as their shortcuts.
- Get suggestions for the next command when building a chain.
- More consistent handling of ranges, cumulative changes and units in command values.

Scope: published V22 plus engine and suggestion fixes only. Same 126 executable actions; no new actions or richer dev features. Source scope check passed. Representative live scratch smoke covered plain ranges, cumulative increments and negative rotation. Automated source checks and mocked Figma checks are not full native-Figma coverage.

## Version 22

- Published on: 2026-11-24
- Published grammar source: `00175343bf1ce613d4b2847f7d76835fe5bff637`
- Main reconciliation: `e99d5bd336ac68ce9837e983253aae2a697714aa`
- Scope: grammar-only release. Later feature work remained on dev.

This ledger is release metadata. The published-source commit above identifies the exact plugin source; subsequent ledger-only commits do not change the plugin build.
