# Version 24 release context

Status: unreleased and provisional. Do not treat this record as approval to publish.

## Baseline and candidate

- Previous published version: V23, baseline `96ea3df4cee3a5709f284e3482c243b0e16d46af`.
- Candidate: `/private/tmp/hotkey-version24-20261125`, branch `release/version24-swap-lineheight-20261125`.
- Candidate: clean local commit `c36660cf9d373532404a083e2720255d143d51a9`, with the independently accepted parser and suggestion corrections included.
- Source candidate must not be edited from this release workspace.
- Parser and suggestion corrections are now independently source-accepted for this bundle. Final source hashes: suggestions `4bc0481b371d65dd6ce1caf28d9e6d98a4fb0302bdac68fee1198586b790c961`, parser `0f42427c8590c43e31dafe9c80d570f5c99c6a46f47986a81233ed2f0e0194d6`, grammar `b839f74dddb0d7ff736cbb10504d58b878fea5c089ada012f148f2476ccc8c50`.
- Independent verification passed: 88 checks, text/typecheck/build/diff.

## Candidate scope for later copy

- Improved existing `swap`, `swapx`, and `swapy` placement and restriction checks. Swaps use visible layer bounds for rotated placement. Axis-only `swapx` and `swapy` are restricted to free-positioned siblings in one container and reject Auto Layout or different-frame cases; general `swap` remains available across containers subject to restrictions.
- New `reverse` and `rotate` positions for three or more layers.
- New alignment commands: `al`, `ac`, `ar`, `at`, `am`, `ab`.
- New arrange commands: `front`, `fwd`, `back`, `bwd`, `dh`, `dv`.
- New executable text commands: `t:"..."`, `append:"..."`, `prepend:"..."`, `replace:"old"=>"new"`, and `replaceall:"old"=>"new"`, with highlighted-range precedence. The independently accepted parser and suggestion corrections are included in the final source.
- Improved `lhp` and `lhpx` handling for Auto and mixed fonts, sizes, and heights; new `lha` resets line height to Auto.
- New `inv` behavior for solid, gradient, and image fills, with safe skip/report behavior for unsupported or unsafe cases.

## Verification boundary

- Native narrow tests passed only `al`, plain `replaceall`, and solid `inv` at 08:19 on exact `fbe2cc3`.
- Broader native verification remains incomplete. Source and mock coverage must not be presented as native Figma evidence.
- Community plain-text assumptions and its character limit are not verified. Do not claim either as confirmed.
- Copy remains provisional until the source settles and the owner approves it.
- Text-suggestion corrections are accepted in the final reviewed source and are included in the prepared copy. The candidate is not release-ready by this record alone.
- Prepare Community, GitHub, and repo notes locally with identical core wording when requested.
- The signed-in Community Manage resource's “Edit this page” dialog edits listing metadata only and has no version-notes field. The actual desktop code-update release-note field format and character limit remain unverified. Do not infer that limit from Name or Tagline fields, and do not claim Community plain-text behavior or limits are confirmed.

## Required clarification before drafting

- The final reviewed candidate and explicit copy request have now arrived; the three local review outputs are prepared. Do not treat them as release readiness or approval.

## Prepared local review outputs

- Community notes: `releases/v24-community.md`
- GitHub release body: `releases/v24-github.md`
- Repo notes: `releases/v24.md`
