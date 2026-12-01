# Version 24 complete-round release context

Status: preparation only. V24 is chosen, but this is not release-ready and no public action is authorized.

## Source state

- Previous published baseline: V23, `96ea3df4cee3a5709f284e3482c243b0e16d46af`.
- Integration source: `/Users/navaneethvenu/.cache/instinct/hotkey-v24-complete-round`, branch `release/version24-complete-round-20261126`.
- Review snapshot is now `ddab1e36e8f1c45c71b4725a28c92513026d0aa6` for the drafts. The production source is clean and has no `Co-Authored-By` trailer.
- At `ddab1e3`, fixed sizing `afi`, `awfi`, and `ahfi`, `swapf`, text cases, mocks, and build pass. Independent checks pass for all 126 V23 action entries, 12 baseline parser fixtures, 8 candidate parser fixtures, 2 executor checks, and 15 split rich-rollback acceptance cases. Regenerated catalog remains 187 commands, 748 examples, and 44,403 cases.
- Bounded native checks pass for production split dispatch and rich rollback, Auto Layout split reflow with three children and exact 16px gap while retaining settings, ordinary `swapf` paint exchange with strokes unchanged plus rejection of style-backed and actual variable-bound paints, and the real production parameter UI split suggestion, execution of three selected nodes, console history update, and reopen history order. All plugin source modules matched except the test-only throw in the text module; the controller was a separate private test entry. Broader full-plugin behavior and other native failure modes remain unverified. The normal entry used the unchanged production manifest ID `1504713278524433842`, production `code.js`, and production `ui.html`; manifest-backed clientStorage/history passed.
- Existing source-level reports remain source/mock evidence, not native Figma proof. Do not mark V24 ready.
- Historical caveat: the old private test manifest had no ID and produced history errors. That limitation does not apply to the current normal-entry test, which used production manifest ID `1504713278524433842`, production `code.js`, and production `ui.html`, and passed clientStorage/history reopen behavior.
- Standing release-model hard gate: compare the full command-shortcut catalog and parser-only features against verified V23. Any absent entry blocks release unless restored or accompanied by explicit written removal approval.
- Preserve prior approvals and migrations, including intentional `ts14`/`nofs14` aliases and V22 grammar migrations. Any exception must cite explicit evidence in the audit.
- Independent V22/V23 audit reports all 126 action entries retained in `8b1539e`; 45 older tag spellings remain missing as entries, and parser forms must be checked separately rather than treated as lost behavior.
- Do not claim `split` existed in a published version. `dbf0b80` rich-text introduction is not an ancestor of V21, and no V1-V22 split dispatch was found; split was present in dev only.
- Public status for `split` is not established by the tag scan. Keep its final New/Changed classification provisional until the audit is corrected.
- All eight text cases are present in V24 and absent from V22/V23. `ts14` is accepted; `fs14` is rejected.
- All 126 V22/V23 action entries are retained in `8b`. The 45 earlier tag absences are mostly grammar/parser forms, not confirmed lost actions.
- Fixed sizing `afi`, `awfi`, and `ahfi` were public V13-V21 behavior and are restored in the `ddab1e3` review snapshot; their executor mock passes. Current `fit`, `fill`, and `hug` are not replacements.
- `swapf` is restored at `ddab1e3`; its mock and bounded native paint checks pass. Broader native paint failure modes remain unverified.
- Selection traversal and filters remain, but broader group/ungroup, lock/hide, rename, and collapse features are unbuilt and must not be invented.
- Older built source backup: `/Users/navaneethvenu/.cache/instinct/hotkey-built916f944-20261126`, source commit `916f944ed69a0c74d847680fc07e42e52dc0eaa`.
- The release workspace is the only writable copy workspace. Do not edit the integration tree or backup.

## Release-page structure

All three outputs use the same core wording, grouped by user task, with `New`, `Improved`, `Changed`, or `Fixed` labels inside each area:

1. Version 24 and a short plain-language theme line.
2. Breaking or changed syntax and behavior, with migration guidance.
3. Text and content: split, quoted delimiters, duplication, set/append/prepend/replace/replaceall, rich text styling and rewrite, and highlighted-range behavior.
4. Auto Layout and layout: smart sizing/application, alignment, gaps, and the final `al` mapping.
5. Move and arrange: swap restrictions and visible-bounds placement, reverse/rotate, alignment, arrange, and final `sa` mapping where relevant.
6. Fills and strokes: replace, add, insert, delete, invert, and safe skip/report behavior.
7. Create and repeat: node creation and `each` loops.
8. Search and suggestions: parser, discovery, quoted grammar, and catalog parity.
9. Separate readiness gates, never mixed into user-facing copy.

## Built feature families to include once integrated and verified

- Split text by the default delimiter or a quoted delimiter on whole text layers only; it rejects active ranges. Source-level rich-style preservation, ID restoration ordering, and rollback are accepted by 15 independent cases. Bounded native coverage also passes the forced-after-delete rollback path, Auto Layout reflow/settings path, and normal production suggestion/history path; other native failure modes remain unverified.
- Text duplication, rich text styling, text rewrite/case operations, transactional set/append/prepend/replace/replaceall, and `each` loops.
- Node creation commands and smart Auto Layout behavior.
- Fill and stroke replacement, add, insert, delete, and inversion.
- Contextual `swap`, `swapx`, `swapy`, `reverse`, `rotate`, line-height Auto/mixed handling and `lha`, alignment, arrange, and catalog/search parity.
- Solid, gradient, and image inversion with safe skip/report behavior.

## Known command spellings from the older built source

The older source records these families: `split`, `dup`, `each(...)`, `eachA..B(...)`, `fw`, `ts`, `ta`, `tt`, `uc`, `lc`, `tc`, `smc`, `ucr`, `lcr`, `tcr`, `senr`, `upper`, `lower`, `sentence`, `title`, `nr`, `nl`, `ne`, `np`, `ns`, `nv`, `nt`, `nf`, `nse`, `nst`, `nct`, `nsh`, `ncb`, `ntb`, `nsd`, `nsr`, `npg`, `ndv`, `fa`, `fi`, `fd`, `sa`, `si`, `sd`, `ax`, `ay`, `aa`, `al`, `alx`, `aly`, `gap`, `gapx`, and `gapy`.

The reviewed mapping is: `al` is Align Left; Auto Layout retains `ax`, `ay`, `aa`, `gap`, `gapx`, and `gapy`; `sa` adds a stroke; and `salign` groups stroke alignment with `sai`, `sac`, and `sao`.

## Required readiness gates

- Direct state is currently `ddab1e3`; source-level and bounded native split, Auto Layout, swapf, and normal split suggestion/history paths are accepted. Broader full-plugin behavior, other native failure modes, Community field verification, and owner review remain open and block release.
- `al` versus Auto Layout application and `sa` versus stroke-family mapping are resolved in the final catalog.
- Feature-loss guard proves the older built actions are present, including `split`.
- Split safety must cover default and quoted delimiters, fonts/rich text preservation after character assignment, selection order, mixed unsupported nodes, failure rollback, and active-range rejection.
- The worker's regex-count gate is rejected because its group counts use the wrong V10 baseline and omitted a blocking exit. Do not treat it as evidence.
- Focused regression, typecheck, build, full catalog and suggestion parity checks pass on the integrated tree.
- `swapf` has passing mock and bounded native checks at `ddab1e3`; broader native paint failure modes remain unverified. Do not use `ac26bd7` as evidence for this feature.
- Native evidence is reported separately. No source/mock test is presented as native Figma proof.
- Desktop Community release-note format and character limit remain unverified. Do not infer them from metadata fields.
- Owner reviews all three local outputs before any publish action.
- Future build rule: before the next command work, document missing, mixed, locked, empty, and read-only cases for every node type, handle them strictly, then complete native proof. This rule does not trigger a re-audit of the existing V24 commands.

## Publisher fields to fill only from verified source and existing listing records

- Version: `24`.
- Title: retain the existing Hotkey listing title unless the owner changes it.
- Description, owner, team, contributor, privacy, security, and network-access answers: retain existing listing values and verify against the accepted source/manifest before final handoff. Do not invent a new claim from the draft.
- Release notes: identical core wording in Community, GitHub, and repo outputs. Community format remains provisional because its actual desktop field is unverified.

## Timing

- Structure, prepared context, and the single source question: returned before 17:25 IST.
- Drafts are reviewable at `ddab1e3`. Bounded native coverage is recorded, but broader full-plugin behavior and other native failure modes remain unverified. Do not mark ready or published.
