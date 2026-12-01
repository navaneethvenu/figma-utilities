# Version 24

> Local review snapshot: `ddab1e3`. Source-level and bounded native checks pass for split, Auto Layout, swapf, and the normal split suggestion/history path. Broader full-plugin coverage and publisher review remain open. Draft not ready.

## Text and content

- **New:** Split whole text layers into separate text layers with `split` using spaces, or `split:"delimiter"` using a quoted delimiter. `split` rejects an active text range and requires the whole text layer.
- **New:** Set text with `t:"text"`, append or prepend text with `append:"text"` and `prepend:"text"`, or replace the first or all matches with `replace:"find"=>"replace"` and `replaceall:"find"=>"replace"`.
- **New:** Apply text size, weight, alignment, Figma text case, case styling, and case rewrites with `ts`, `fw`, `ta`, `tt`, `uc`, `lc`, `tc`, `smc`, `ucr`, `lcr`, `tcr`, and `senr`. The `upper`, `lower`, `sentence`, and `title` commands rewrite text directly.
- **Improved:** Quoted set, append, prepend, and replace commands use the highlighted range when one is selected, preserve supported styling, and skip unsupported or failed changes without claiming success. Text styling and case commands apply to the whole text node.

## Move and arrange layers

- **Changed:** For free-positioned siblings in one container, `swapx` and `swapy` swap only the selected axis. They now reject Auto Layout and cross-container selections instead of applying general slot or container swaps. Use `swap` for general swaps, where the layers meet the placement restrictions.
- **Improved:** `swap` places rotated layers using their visible bounds and checks destinations before changing layers.
- **New:** Reverse or rotate the positions of three or more layers with `reverse` and `rotate`.
- **New:** Align layers left, horizontally centered, right, top, vertically centered, or bottom with `al`, `ac`, `ar`, `at`, `am`, and `ab`.
- **New:** Bring layers to the front or back, move them forward or backward, or distribute them horizontally or vertically with `front`, `fwd`, `back`, `bwd`, `dh`, and `dv`.

## Auto Layout

- **New:** Set both Auto Layout sizing axes to Fixed with `afi`, or set only the width or height axis with `awfi` and `ahfi`.

## Line height

- **Improved:** `lhp` and `lhpx` handle Auto line height and text with mixed fonts, sizes, or line heights by working through the styled ranges.
- **New:** Reset selected text to Auto line height with `lha`.

## Fills and strokes

- **New:** Add, insert, or delete fills with `fa`, `fi`, and `fd`, and add, insert, or delete strokes with `sa`, `si`, and `sd`.
- **New:** Invert selected solid, gradient, and image fills with `inv`. Unsupported, unsafe, or unavailable fills are skipped and reported without changing them.
- **New:** Swap matching fill paints across a selection with `swapf`, while leaving strokes unchanged.

## Create and repeat

- **New:** Create rectangles, lines, ellipses, polygons, stars, vectors, text, frames, sections, stickies, connectors, shapes with text, code blocks, tables, slides, slide rows, pages, and page dividers with `nr`, `nl`, `ne`, `np`, `ns`, `nv`, `nt`, `nf`, `nse`, `nst`, `nct`, `nsh`, `ncb`, `ntb`, `nsd`, `nsr`, `npg`, and `ndv`.
- **New:** Run a command for every selected layer with `each(...)`, or over an inclusive numeric range with `eachA..B(...)`.

## Search and suggestions

- **Improved:** Command search, quoted values, text commands, loops, and chained commands now share the same parsing rules, so suggestions match commands that can run.
