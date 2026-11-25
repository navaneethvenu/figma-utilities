# Version 24 candidate scope, unreleased

This candidate is based on published main `96ea3df4cee3a5709f284e3482c243b0e16d46af`. Native Figma smoke testing is pending; current verification is mocked or source-based unless stated otherwise.

## Included

- Existing `swap`, `swapx`, and `swapy` commands use the reviewed contextual behavior for free-positioned geometry, auto-layout order slots, cross-container moves, restriction preflight, and rollback. Evidence: `src/plugin/set-properties/utils/swap/swap-position.ts`, `scripts/contextual-swap-harness.ts`, and validated component commit `7059951`.
- Existing `reverse` and `rotate` commands are included with visual reading-order semantics for free-positioned layers and deterministic sibling-slot semantics for auto-layout. Typed shortcuts and display names are distinct and unambiguous: `reverse`/“Reverse positions” and `rotate`/“Rotate positions”. Evidence: `src/plugin/set-properties/utils/swap/swap-position.ts` and the contextual-swap harness.
- Existing `lhp` and `lhpx` handle AUTO, mixed-font, mixed-size, and mixed-line-height text ranges by measuring or converting each styled range. `lha` resets line height to Auto. Evidence: `src/plugin/set-properties/utils/text/set-text-spacing.ts`, `scripts/verify-lineheight-smoke.cjs`, and reviewed lineage `29a6abf`, `ccd38d0`, `d5e5f53`, `7f7b989`, `395949f`.
- The recovered Nov 7 approval authorizes the mixed-font/range rebuild and `lha` naming. Record IDs: `wamid.HBgMOTE5ODk1MjYxMzEyFQIAEhggQUNBMTM2MEM0RjBEODFGREZGQzVEMjdDMTFDMkNEQjkA` and `wamid.HBgMOTE5ODk1MjYxMzEyFQIAEhggQUNCMzUyQkYwNzEzNkZBNUEyNDQyODYyRUI2QjVFNDEA`. Full scope details are in `review-work/version24-swap-lineheight-scope.md`.

## Catalog and exclusions

- Published baseline: 126 executable commands. Candidate catalog: 129. The only catalog addition is the authorized `lha`; `swap`, `swapx`, `swapy`, `reverse`, `rotate`, `lhp`, and `lhpx` retain existing syntax.
- Excluded: `inv`/image inversion, prepend/append, arrange, align, distribute/order, supported-property group fixes, whole dev engine/suggestion work, and other new syntax. No separate reviewed source-plus-approval evidence settled those items for this candidate.
- The actionless `sel` container remains excluded from executable discovery.

## Verification boundary

- Production build and application typecheck use the candidate source. Focused line-height and contextual-swap harnesses are mocked; they do not establish native Figma behavior.
- No release publication, main movement, or release-ledger update is recorded here.
