# Version 24 tentative candidate scope

Status: unreleased. Native Figma smoke pending.

## Included

- Contextual behavior fixes for existing `swap`, `swapx`, and `swapy`, carried from validated component commit `7059951`.
- Existing `reverse` and `rotate` use visual reading order for free-positioned layers and deterministic sibling slots for auto-layout. Typed shortcuts and display names are unambiguous.
- Standing evidence: `decisions/hotkey-swap-semantics.md` and the recovered Sep 19 approval authorize reverse/rotate as existing features with visual reading order for free and auto-layout contexts and deterministic swap labels. The implementation is ported only from the reviewed `reorderSelectedElements` source and its existing swap dependency graph.
- Focused contextual-swap harness coverage.

## Authorized line-height evidence

The recovered Nov 7 user record authorizes the mixed-font/range rebuild and `lha` naming: the user confirmed `lhp`/`lhpx`, reported mixed-font failure, requested reset-to-auto, and answered “BOTH” to the proposed mixed rebuild plus `lha`. The record IDs are `wamid.HBgMOTE5ODk1MjYxMzEyFQIAEhggQUNBMTM2MEM0RjBEODFGREZGQzVEMjdDMTFDMkNEQjkA` and `wamid.HBgMOTE5ODk1MjYxMzEyFQIAEhggQUNCMzUyQkYwNzEzNkZBNUEyNDQyODYyRUI2QjVFNDEA`.

## Catalog

- Published-main baseline: 126 executable commands.
- Candidate delta: three existing-command additions, `lha`, `reverse`, and `rotate`, plus behavior changes to existing swap and line-height commands.
- Explicitly excluded: `inv`, image inversion, prepend/append, and all other new syntax.

## Excluded line-height work

Nov 7 implementation lineage `29a6abf`, `ccd38d0`, `d5e5f53`, `7f7b989`, and `395949f` is included under the recovered user authorization above. The prior Version 22 deferral is superseded for this candidate by that explicit command-level evidence.

## Remaining queue audit

- Arrange, align, distribute, and order: excluded. No reviewed source commit authorizing an existing published command change was found.
- Supported-property groups: excluded. No separate reviewed fix or user-level evidence was found in the preserved branches or release records.
- Prepend/append: excluded. The reviewed `887370a` fix targets dev-only text-command machinery absent from published main, so including it would add syntax rather than repair a published command.
- Image inversion: excluded because repository evidence found implementation/branch history but no user authorization for `inv` syntax.

## Native evidence

- Strict browser runner bundle SHA: `61d75c6db12b1f1a3f9004c3904ff1e78d4f31c009713c31363824106b3fb4ab`.
- Candidate: `e5a8f58`.
- Web Figma actual run: `2026-11-25 17:09:25`.
- Aggregate: 13 passed, 0 failed, 13 total, `overallPass: true`.
- Persisted results and screenshot/count evidence are available to the user.
- This is native evidence for the swap-plus-line-height subset recorded at `e5a8f58`; it does not cover the subsequently added reverse/rotate commands and does not establish full-round readiness. Strict reruns are not required; cheap reverse/rotate cases remain a separate runner follow-up.

### Focused native proof

- Candidate: `d46cb26dca80807ac168a6f6ecaf7de313564c41`.
- Focused bundle SHA: `3ed471d829f93655e9c87b19b22ae26169468fc2548e349645fb9882c12469a4`.
- Web run: `18:13:19`; aggregate 4 passed / 0 failed / 4 total / `overallPass: true`.
- Page evidence: `11:4`; console, pixel, and parent evidence captured.
- Strict 13-case run was not rerun.
- Discarded URL/file `5M6Y5PpqyKREv0hpfBBC2W` is unavailable and must not be reused.

## Additional due diligence and trimmed scope

- Published main `96ea3df` has no executable `src/plugin/set-properties/utils/text/apply-text-command.ts` pipeline. It contains only suggestion metadata references to `pre:`, `post:`, and `+t`. Therefore `887370a` cannot be ported without importing dev-only machinery; prepend/append is excluded as an evidence-backed source-scope block, not as a naming decision.
- Recovered Oct 11 approval authorizes `inv`/image edge-case testing with Unsplash/results. It does not authorize new `inv` syntax. Implementation provenance is `8ae942f`; syntax approval remains unresolved, so the implementation stays excluded.
- Native evidence bundle: strict browser runner bundle SHA `61d75c6db12b1f1a3f9004c3904ff1e78d4f31c009713c31363824106b3fb4ab`, candidate `e5a8f58`, actual Web Figma run `2026-11-25 17:09:25`, aggregate 13 passed / 0 failed / 13 total. Persisted results and screenshot/count evidence are available to the user.

## Queue audit follow-up

- Arrange/align/distribute/order: no published-main executable declarations or reviewed existing-command fix were found. Recommendation: keep these out unless a concrete existing shortcut mapping is supplied; if new names are proposed, run a typed-shortcut collision audit first.
- Supported-property groups: published main already contains supported-node checks for existing fit, padding, fill, stroke, dock, and wrap operations. No separate regression reproducing a false group rejection was found in the preserved fixes. Recommendation: provide a concrete existing command/node-type failure before changing those lists.
- Prepend/append: published main has suggestion metadata only and no executable text mutation pipeline, so `887370a` remains blocked as source scope rather than naming.
- `inv`: recovered Oct 11 approval covers Unsplash/image edge-case testing, not new `inv` syntax. Keep implementation and syntax out; the image runner remains separate.
