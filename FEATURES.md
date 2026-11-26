# Version 24 candidate scope, unreleased

This candidate is based on published Version 23 main `96ea3df4cee3a5709f284e3482c243b0e16d46af`. Native Figma evidence is recorded only for the earlier focused runner surfaces; the current expanded source changes require fresh native smoke.

## Included

- Existing `swap`, `swapx`, and `swapy` commands use the reviewed contextual behavior for free-positioned geometry, auto-layout order slots, cross-container moves, restriction preflight, and rollback. Evidence: `src/plugin/set-properties/utils/swap/swap-position.ts`, `scripts/contextual-swap-harness.ts`, and validated component commit `7059951`.
- Existing `reverse` and `rotate` commands are included with visual reading-order semantics for free-positioned layers and deterministic sibling-slot semantics for auto-layout. Typed shortcuts and display names are distinct and unambiguous: `reverse`/“Reverse positions” and `rotate`/“Rotate positions”. Evidence: `src/plugin/set-properties/utils/swap/swap-position.ts` and the contextual-swap harness.
- Existing `lhp` and `lhpx` handle AUTO, mixed-font, mixed-size, and mixed-line-height text ranges by measuring or converting each styled range. `lha` resets line height to Auto. Evidence: `src/plugin/set-properties/utils/text/set-text-spacing.ts`, `scripts/verify-lineheight-smoke.cjs`, and reviewed lineage `29a6abf`, `ccd38d0`, `d5e5f53`, `7f7b989`, `395949f`.
- The recovered Nov 7 approval authorizes the mixed-font/range rebuild and `lha` naming. Record IDs: `wamid.HBgMOTE5ODk1MjYxMzEyFQIAEhggQUNBMTM2MEM0RjBEODFGREZGQzVEMjdDMTFDMkNEQjkA` and `wamid.HBgMOTE5ODk1MjYxMzEyFQIAEhggQUNCMzUyQkYwNzEzNkZBNUEyNDQyODYyRUI2QjVFNDEA`. Full scope details are in `review-work/version24-swap-lineheight-scope.md`.

- Current-round command design uses complete mnemonic families. Published V23 has Auto Layout behavior commands `ax`, `ay`, `aa`, and `gap*`; it has no executable `al`, `alx`, or `aly`, so alignment uses the complete short family `al` (Align left), `ac` (Align horizontal centers), `ar` (Align right), `at` (Align top), `am` (Align vertical centers), and `ab` (Align bottom). The `al` token is intentionally documented with both plausible user associations: Figma’s official UI calls the layout feature “Add auto layout,” while its alignment UI calls the action “Align left”; the published command set has no executable `al` Auto Layout command, so the complete alignment family is the less ambiguous typed mapping. Arrange uses `front`, `fwd`, `back`, `bwd`, `dh`, and `dv`, keeping stack actions word-like and distribution actions parallel. Text uses one value grammar: `t:"..."` sets whole contents, `replace:"old"=>"new"` replaces the first match, `replaceall:"old"=>"new"` replaces all matches, and `append:"..."`/`prepend:"..."` mutate the selected text. Legacy `+t`, `pre:+t`, and `post:+t` remain compatibility aliases where the executable text pipeline is ported. Each action is named for the user’s mental operation and surfaced through command-name discovery.

- Text mutation is fail-closed for empty nodes, malformed or incomplete styled-text snapshots, missing restoration setters, variable-bound text, OpenType features, and text-style overrides. Supported hyperlinks, list/paragraph fields, decorations, style IDs, fonts, fills, spacing, and line-height fields are snapshotted and restored on mutation failure; dynamic-page async style-ID setters are preferred. A host failure during rollback can still be non-lossless and is reported explicitly. Evidence is source/typechecked and mock-harness verified; native Figma evidence for this transaction boundary is not yet available.

- Bare `inv` covers safe SOLID, GRADIENT_LINEAR/RADIAL/ANGULAR/DIAMOND, and IMAGE fills. Alpha, opacity, gradient-stop positions, transforms, blend mode, visibility, and unrelated paint metadata are preserved. Mixed fills, variable-bound paints, style-backed fills, unsupported paint types, unavailable images, UI failures, and assignment failures are skipped or reported without claiming success. This expanded behavior is source/mock verified only until native smoke.

## Catalog and exclusions

- Published baseline: 126 executable declarations. The current source adds authorized `lha`, `reverse`, `rotate`, `inv`, six alignment actions, and six arrange actions; text mutations are parser commands backed by the ported text pipeline rather than catalog declarations. Generated-catalog tooling is absent in this published-main candidate, so the final flattened count must be regenerated from the release source before publication. Existing `swap`, `swapx`, `swapy`, `lhp`, and `lhpx` retain their syntax.
- Current-round implementation adds the reviewed arrange/alignment family, text mutation family, and safe fill inversion described above. Suggestions and command-name discovery must expose canonical names and aliases without changing existing learned command behavior.
- The actionless `sel` container remains excluded from executable discovery.

## Verification boundary

- Production build and application typecheck use the candidate source. Focused line-height and contextual-swap harnesses are mocked; prior native evidence does not establish the expanded arrange, text, or general-fill behavior.
- No release publication, main movement, or release-ledger update is recorded here.
