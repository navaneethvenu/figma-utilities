# Version 25 candidate scope, unreleased

This candidate is published Version 24 main (`e58d50a`) plus ten new layer commands. Nothing else from dev is included; the Hotkey palette and its menu entry stay on dev and are not part of this candidate.

## Included

- `sela` selects all sibling layers in the current container; with nothing selected it selects every top-level layer.
- `group` groups the selected layers (they must share one container). `ungroup` ungroups every selected group and skips non-groups.
- `lock` and `unlock`, `hide` and `show` set the matching property on the selected layers.
- `rename:"name"` renames the selected layers. `$n` is replaced by the layer's position (1, 2, 3...). Without `$n`, every selected layer gets exactly the name you type, with no numbering. Empty names are refused.
- `frame` wraps the whole selection in one frame (common parent only; refuses with a one-line message when nothing is selected or layers are in different containers).
- `alf` wraps the selection in an auto layout frame with direction, spacing and padding inferred from the layout. On a single selected frame it turns auto layout on for that frame. `al` is unchanged (Align Left).
- Evidence: `src/plugin/set-properties/utils/selection/selection-ops.ts`, command declarations in `src/plugin/set-properties/prop-list.ts`, tests in `scripts/test-selection-ops.cjs` (selection ops through a mocked Figma, plus rename through the real parser).

## Verification boundary

- Native Figma (Dec 1, disposable draft, development build): menu entries, `sela`, `group`, `ungroup`, `lock`, `unlock`, `hide`, `show`, `rename:"smoke test $n"` on two layers (before the no-auto-numbering change), `frame` on two layers, and `alf` on one selected frame passed. On the overlapping test layers `alf` inferred a negative gap.
- Not verified natively: `rename` without `$n` on several layers (behavior changed after the native run) and `$n` on three or more layers or against canvas order, `alf` on a multi-layer selection, `frame` and `alf` have no dedicated mocked tests.
- Pre-publish checklist: (1) one native smoke of this palette-free release build while his Mac is idle, in a throwaway package without repointing his installed plugin; include `rename` without `$n` on several layers, `rename` with `$n` on three or more layers, and the other nine commands; (2) V25 notes from the Hotkey Releases writer; (3) written approval to push, move main and publish.
- Catalog: 205 executable shortcuts in V24 main, 215 here; none removed.
- No release publication, main movement, or release-ledger update is recorded here.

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
- Restored built command families include fill and stroke paint editing, node creation and text duplication, Auto Layout behavior, text case/formatting, `each(...)` selection/range loops, and `split` text cloning. `split` supports a default space delimiter and quoted delimiters, preserves source selection order, skips unsupported selected nodes, and reports font/clone failures without claiming a complete split. Evidence is in the restored utility modules, parser, command smoke suite, and feature-loss guard.

## Catalog and exclusions

- Published baseline: 126 executable declarations. The integrated source generates 183 executable entries and 37 groups, excluding parser-only text mutations. The source/parser audit exercised 732 executable examples, 43,416 generated cases, and 105,788 suggestion labels. These are source/mock checks, not native Figma evidence. Existing `swap`, `swapx`, `swapy`, `lhp`, and `lhpx` retain their syntax.
- Current-round implementation adds the reviewed arrange/alignment family, text mutation family, and safe fill inversion described above. Suggestions and command-name discovery must expose canonical names and aliases without changing existing learned command behavior.
- The actionless `sel` container remains excluded from executable discovery.

## Verification boundary

- Production build and application typecheck use the candidate source. Earlier native smoke passed narrow alignment (`al`), plain text replacement, and solid-fill inversion paths. It does not establish styled text transaction rollback, gradient inversion, image inversion, split, or the restored family set; focused harnesses remain source/mock evidence for those paths.
- No release publication, main movement, or release-ledger update is recorded here.
