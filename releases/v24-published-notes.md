# Version 24 release notes (PUBLISHED 2026-12-01)

Status: published. This is the exact final text live on the Figma Community page under Version 24 (December 1, 2026). The other releases/v24*.md files in this folder are preparation-round drafts from 2026-11-26; their "draft" and "unreleased" status lines describe the preparation round only, not the published state. This file is the durable published record.

---

Hotkey V24 adds commands for text, creating layers, colour, aligning and arranging. It also improves command search, makes swaps in grid layouts keep every layer's size, and fixes corner radius on mixed selections.

New

Text

- `ts` sets text size, `fw` sets font weight, and `ta` sets horizontal alignment.
- `tt` displays Figma's text case without changing the text.
- `uc`, `lc`, `tc`, and `smc` style text as uppercase, lowercase, title case, or small caps.
- `ucr`, `lcr`, `tcr`, `senr`, `upper`, `lower`, `title`, and `sentence` change the actual letters.
- `lha` sets line height back to Auto.

Create

- `nr` rectangle, `nl` line, `ne` ellipse, `np` polygon, `ns` star, and `nv` vector.
- `nt` text, `nf` frame, `nse` section, `nst` sticky, and `nct` connector.
- `nsh` shape with text, `ncb` code block, `ntb` table, `nsd` slide, and `nsr` slide row.
- `npg` page and `ndv` page divider.

Colour

- `inv` inverts fills.
- `swapf` swaps fills between layers.
- `fa`, `fi`, and `fd` add, insert, or delete a fill.
- `s` replaces a stroke colour.
- `si` and `sd` insert or delete a stroke.

Align and arrange

- `al`, `ac`, `ar`, `at`, `am`, and `ab` align layers left, horizontally centred, right, top, vertically centred, or bottom.
- `reverse` and `rotate` reverse or rotate layer positions.
- `front`, `fwd`, `back`, and `bwd` change layer order.
- `dh` and `dv` distribute layers horizontally or vertically.

Back again

- `afi`, `awfi`, and `ahfi` fix auto layout sizing. An earlier release dropped them.

Improved

- Searching for "text" lists the text commands.
- Searching for an exact command name also lists related commands.
- `lhp` and `lhpx` work with Auto line height and mixed fonts.

Fixed

- `swap`, `swapx`, and `swapy` now work on layers inside grid auto layout.
- Corner radius commands (`r12`, `rt`, `rb`, `rl`, `rr` and the single-corner forms) now apply to every layer that has a radius when the selection also holds text or other layers without one.

Changed

- `swapx` and `swapy` swap positions only. In a grid, layers keep their size and row and column span. If two layers cannot trade places without resizing or moving a third layer, the swap refuses with a one-line message and nothing moves.
