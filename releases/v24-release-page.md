# Version 24 publisher-page draft

Status: local review draft only. Do not enter or publish.

## Listing fields

- Version: `24`
- Title: `Hotkey`
- Plugin ID: `1504713278524433842`
- Owner/publisher: retain existing listing owner, `werb.co`
- Contributor: retain `Navaneeth Venu`
- Description: Hotkey lets you change Figma layers by typing compact commands. Version 24 adds text operations, layer creation, repeated commands, richer paint controls, Auto Layout tools, and expanded arrangement and search support.
- Feature organization: Text and content; Move and arrange layers; Auto Layout; Line height; Fills and strokes; Create and repeat; Search and suggestions.

## Data, privacy, and security answers grounded in source

- Network access: No external network domains are declared. The manifest sets `networkAccess.allowedDomains` to `["none"]`.
- Document access: The manifest uses `dynamic-page`, and commands operate on the current selection and page.
- Analytics or telemetry: No analytics or telemetry path was found in the reviewed source. Treat this as a source finding for owner review, not a substitute for the listing's legal/privacy declaration.
- Image processing: Image-fill inversion uses the plugin's hidden UI path and does not declare external network access.
- Privacy wording: Keep existing listing privacy and team answers unless the owner verifies a change. Do not add a stronger legal claim from source inspection alone.

## Release notes

Use the wording in `v24-community.md`, `v24-github.md`, and `v24.md`. They share identical core wording.

## Migration and breaking behavior

- `swapx` and `swapy` remain axis-only swaps for free-positioned siblings in one container. They now reject Auto Layout and cross-container selections. Use `swap` for general swaps.
- Verified mapping migration: `al` is Align Left in V24. Auto Layout uses `ax`, `ay`, `aa`, `gap`, `gapx`, and `gapy`; the older Auto Layout `al`/`alx`/`aly` mapping is not retained. Stroke add is `sa`; stroke alignment is grouped under `salign` with `sai`, `sac`, and `sao`.

## Readiness gates

- Reviewed source snapshot: `ddab1e3`. Independent checks pass for all 126 V23 action entries, 12 baseline parser fixtures, 8 candidate parser fixtures, 2 executor checks, 15 split rich-rollback acceptance cases, and the regenerated catalog reports 187 commands, 748 examples, and 44,403 cases. These are source/mock checks, not native proof.
- Bounded native checks now pass for production split dispatch and rich rollback, Auto Layout split reflow with three children and exact 16px gap while retaining settings, ordinary `swapf` paint exchange with strokes unchanged plus rejection of style-backed and actual variable-bound paints, and the real production parameter UI split suggestion, execution of three selected nodes, console history update, and reopen history order. All plugin source modules matched except the test-only throw in the text module; the controller was a separate private test entry. Broader full-plugin behavior and other native failure modes remain unverified. Do not call the release ready or published.
- `afi`, `awfi`, and `ahfi` are restored in `ddab1e3` and their executor mocks pass. `swapf` native bounded checks pass as described above. The normal entry used the unchanged production manifest ID `1504713278524433842`, production `code.js`, and production `ui.html`; manifest-backed clientStorage/history passed through console update and reopen behavior.
- Verify the actual desktop Community release-note field format and limit. The metadata edit dialog did not expose that field.
- Owner review is required before any public action.
