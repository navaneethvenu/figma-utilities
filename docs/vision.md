# Hotkey vision

_Captured 2026-09-19 from a design conversation with Navaneeth._

## The bigger picture

Hotkey today is 162 keyboard commands with a grammar figma's native command interface cannot hold: modifiers, prefixes, chains. The vision grows it in three layers, each useful on its own:

### 1. Custom command palette
Our own interface that opens, still one command box at heart. Unlimited chaining. Recall a previous chain and edit one value instead of rewriting. Live suggestions reading from the same grammar. Figma's native command mode stays available for people who prefer it.

Pain that started this: figma's native interface forces fixed property slots, caps chaining, and gives no way to pull back a previous command and change one value.

### 2. Primitives
Save any command chain as a named, parameterized primitive. Primitives compose: `button` calls nothing, `hero section` calls `button`, `page` calls `hero`. Templates on templates, infinitely nestable. Applies to Figma Motion too: saved, composable animations.

Figma Weave ships the small version of this as tools inside Figma. We want the full-complexity version.

### 3. Non-destructive engine + node editor
The core idea: operations stay alive on the file instead of applying once and forgetting. Define a radial repeat, and it keeps memory: change the count and the same element updates instantly; change the source element's color and it flows through. No undo-redo dance. Adobe booleans (destructive) vs figma boolean groups (live) - but for everything.

The node-based editor is the power-user surface over the same system: dynamic macros, full complexity, and every command you already know works inside it. Extends to motion: staggered keyframes stay editable instead of baked in.

## Architecture decisions

- **Widgets rejected (2026-09-19).** Widgets only wake on interaction; they cannot guarantee live updates, and clicking to make it move defeats the point.
- **Engine-first.** The plugin watches the file while running and recomputes; it reconciles anything that changed while closed the moment it opens.
- Palette = plugin interface. Engine = shared evaluator. Output = real native figma nodes.

## Build order

1. Shortlist commands: selection (needs thinking), text utils (finish what's started), reverse layers, arrange, swap (existing command - rethink how it should work).
2. Custom palette.
3. Primitives.
4. Node editor + non-destructive engine.

Hardening (phases 0-4 in docs/agent-engineering-guide.md) is deliberately deferred. The swap rethink overlaps phase 3's swap invariants; the rest waits.

## Reference points

- Grasshopper / Houdini: procedural, non-destructive, node-based. That's the ambition for figma.
- Figma Weave: the small version, shipped as tools.
- Figma boolean groups: the proof that live operations beat destructive ones.
