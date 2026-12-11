# Hotkey grammar: full map and one-system proposal (merged)

Dec 8, 2026. Built read-only on dev (commit 65d8582). Three inputs merged: my repo map, my six-persona panel round, and Heath's independent review with his own persona rounds and engineering notes. Where Heath corrected the map with file/line evidence, the correction won. Repo untouched.

## 1. The current syntax, element by element (corrected)

| Element | Example | What it means | Note |
| --- | --- | --- | --- |
| Command | `h`, `swapx`, `rename`, `selection` | Letters/word, one action. 206 catalog commands, 1 to 6+ letters | Namespace is not small or tidy |
| Value, number + unit | `h24`, `lh120%`, `x50%` | Attached to the command, no separator | Clean |
| Value, hex | `fa#ff0000` | `#` marks a color | Only use of `#` |
| Value, quoted text | `rename"button"`, `t"hello"` | Quotes wrap text | Colon form (`rename:"x"`) parses in this version; deprecated Dec 9, removed in v2 |
| Value pair, comma | `wh120,80`, `xy50%,50%` | Comma pairs two values in one token | Locale trap: reads as a decimal to half the world |
| Value range | `h10..20` | Distribute across a selection | Only on modifier-enabled commands |
| Origin modifier | `b:h12`, `c:x50%` | 9 tokens (`tl t tr l c r bl b br`) + colon, sets the anchor | NOT gated: silently ignored by commands that do not use it. A real safety gap |
| Operator prefix | `+h10`, `-h24`, `*w2`, `/h2` | Math on the current value | Clean on its own |
| Sequence operators | `++h40/2`, `**w2` | Cumulative/sequence modes | `/2` here is a progression step, not division. Same symbol, two meanings |
| Scoped scale | `sc:w200`, `sc:*w2` | Scale with mandatory axis (`w`/`h` only) | Operator sits after the prefix; only `w`/`h` may follow |
| Set text | `t"hello"` | Replace characters | `t` is also the Top origin token |
| Append / prepend | `+t"x"`, `append"x"`, `post:+t"x"`, `pre:+t"x"`, `prepend"x"` | Add text after / before | FIVE shapes for two actions. `+t` breaks "operators are math" |
| Replace text | `t"a"=>"b"`, `all:t"a"=>"b"`, `replace"a"=>"b"`, `replaceall"a"=>"b"` | First vs all, short vs long names | Four names for two actions |
| Split text | `split`, `split"-"` | Clone by delimiter | `split:` (trailing colon) also parses |
| Repeat text | `*t3` | Repeat N times | TAUGHT by the palette (`*t2`). A real feature, and `*`'s third meaning |
| Loop selector | `each1..3(h$n)` | Per-layer loop; placeholders: only `$n` and `$N` exist, rename-template only (verified Dec 9); `$i`/`$name`/`$id` never implemented | `$n`/`$N` always = 1 inside `each()` (per-layer call) |
| Reorder | `reverse`, `rotate` | Already single-token commands | `reverse positions` is only a tokenizer alias. `rot` is taken (Set Rotation) |
| Axis-value commands | `fitw`, `hugw`, `fillh` | One command + axis value `w`/`h` | The GOOD pattern. The model for `alf` |
| Suffix families | `alf/alfh/alfv`, `cxtl`, also `r/rt/rtl`, `p/pl/pr`, `d/dl/dt` | Separate tokens per variant | `alf` and `cx*` are the real offenders; radius/padding/distribute compose the same way |
| Case commands | `uc` vs `ucr` | Style vs rewrite | The `r` means "rewrite" but is never stated |
| Constraint family | `c cc cs cx cy cxl cxr cyt cyb cxtl ...` (17) | mode + axis + corner grid | `c` the command vs `c:` the Center modifier |
| Arrow | `=>` | Replace from -> to | Only replace uses it |
| Equals | (unused) | Nothing today | Reserve it; never let it grow a meaning by accident |
| Percent | `x50%` | Percent unit | Clean |
| Space | between tokens | Chain separator | Clean |
| Dot-dot | `..` | Range | `h10...20` (three dots) fails with a confusing error |
| Parentheses | `each(...)` | Loop body | Only paren construct |
| Chains | `w100 h24 fa#ff0000` | Space-separated tokens | The cleanest part |

### The colon today means six things

1. Origin modifier: `b:h12`
2. Optional decoration before a text value: `t:"hello"`, `split:"-"` (text-command regexes)
3. Same decoration via a second code path: `rename:"x"` (`validateValue`)
4. Legacy text prefix: `all:`, `pre:+`, `post:+`
5. Scoped scale: `sc:w200`
6. Palette teaching strings: suggestions print `t:"text"` while templates are colon-less, so the box teaches the form the grammar should not have

## 2. Every modifier-like element, one list

| Modifier | Shape | What it does | Problem |
| --- | --- | --- | --- |
| Origin | `tl: t: tr: l: c: r: bl: b: br:` | Anchor point | Silently ignored by commands that do not consume it; `t:` vs `t"` resolved by an invisible quote rule |
| Scope | `sc:` | Scoped scale, axis `w`/`h` mandatory | Operator placement flips (`sc:*w2` vs `*w2`) |
| All-instances | `all:` | Replace every match | A regex fragment inside the text parser, not a real modifier |
| Position | `pre:`, `post:` | Prepend/append target | Glued to `+t`; the only three-part tokens |
| Operators | `+ - * / ++ -- ** //` | Math / sequence modes | `/` doubles as progression step; `*` is also repeat (`*t3`) and `+` is also append (`+t`) |
| Range | `..` | Distribute values | Only on some commands |
| Loop | `each(...)` | Per-layer iteration | Own world: parens, `$`, ranges in one token |

## 3. Why the inconsistencies hurt

- **Six colons.** The palette, parser and docs disagree about what `:` means, so every new command must make a taste call.
- **Silent origin drop.** Type `b:` before a command that ignores it and nothing says anything. A silent guess, the exact thing a grammar should not allow. (Heath's C2; the worst live gap.)
- **`t` vs `t:` and `c` vs `c:`.** Deterministic today (the quote rule in `origin.ts:23`), so these are teaching debt and extensibility debt, not live bugs. Still the two names nobody should have to think about.
- **Suffix families.** `alfh/alfv` shipped as three no-value commands while `fitw` already proves command+value works. 17 constraint names ask users to memorize what one rule could teach.
- **`uc`/`ucr` twins.** A typo changes data (rewrite) or does not (style).
- **Operator dual-use.** `+t` append breaks "operators are math"; `*t3` repeat steals the multiply sign; `/2` after `++` is a step, not division.

## 4. The proposal: one system (merged position)

**Three kinds of things, three shapes, no overlap.**

- **COMMAND: letters/word, one action, 1-6+ letters.** `h`, `alf`, `rename`.
- **VALUE: attached to its command, no separator.** `h24`, `x50%`, `fa#ff0000`, `rename"button"`, `t"hello"`. A colon never STARTS a value. Colon-value forms (`t:"x"`, `rename:"x"`, `split:`) are DEPRECATED (Dec 9, his call: 123 users): removed from palette and docs now; parsing removed only in a versioned v2 with a loud error naming the old form and its fix.
- **MODIFIER: word + colon, before the command.** Origin, `sc:`, `all:`, `pre:`, `post:`. This is the only thing a colon means. Promoting `all:`/`pre:`/`post:` to real modifiers is a tokenizer change with tests, not a docs edit. `sc:` takes only `w`/`h`.
- **OPERATOR: math symbols immediately before the command.** `+ - * / ++ -- ** //`. State the one text exception plainly: `+t` is append (or rename append in v2; his call).
- **SELECTOR: `each(...)`** stays the only paren construct. Placeholders: only `$n` and `$N`, rename-template only (verified Dec 9).
- **CHAIN: space between tokens, comma inside a pair, quotes wrap text.**
- **GRAMMAR_VERSION: a constant printed in the box and in error messages**, so every migration step is testable.
- **Origin: sticky by design (applies to every later position command in the chain). Origin set but never consumed by ANY later command is an ERROR** (his call, Dec 9), not a warning.

**Naming rules:**

1. One action, one name. Variants are values. True for `fit/fill/hug` today; extend the model to `alf` (direction value) and the constraint family (mode + axis + corner values). No token has to disappear for this; the grammar READS them as command+value.
2. A command letter should not also be a modifier letter. `c`/`c:` and `t`/`t:` are latent debt. Do not rename in a minor grammar. If v2 renames: `text` for set-text, `stretch` for stretch-all; Center keeps `c:` (grid symmetry).
3. Sub-action letters are documented in the catalog: `ucr` = `uc` + rewrite.
4. No multi-word commands. `reverse`/`rotate` already exist as single tokens; deprecate the two-word alias. No `rev`, and never `rot` (collides with Set Rotation).
5. `*t3` is a taught feature. Rename to `rep3` in v2 with alias, or keep it and carve `*` a documented exception. Not cleanup; his call.

**Before and after (16 real commands):**

| Before | After | What changes |
| --- | --- | --- |
| `t:"hello"` | `t"hello"` taught; colon form still parses | Teaching only |
| `rename:"x"` | `rename"x"` taught; colon form still parses | Teaching only |
| `split:"-"` | `split"-"` taught | Teaching only |
| `split:` | `split` | Trailing-colon form stops parsing (it never did anything) |
| `all:t"a"=>"b"` | `all: t"a"=>"b"` (v2 tokenizer); blob still parses | `all:` becomes a real modifier |
| `pre:+t"x"` | `pre: +t"x"` (v2); blob still parses | `pre:` becomes a real modifier; `+t` exception documented |
| `sc:*w2` | `sc: *w2` documented as modifier + operator + command | Docs; axis limit stated |
| `alfh` / `alfv` | Same tokens; grammar reads `alf` + direction value, like `fitw` | Docs + catalog model |
| `cxtl` | Same token; reads as `cx` + corner value | Docs + catalog model |
| `reverse positions` | `reverse` (already exists); two-word alias warns | Deprecation of the alias only |
| `b:c` (origin + non-consuming command) | Parses today; never-consumed origin becomes an ERROR (Dec 9) | Behavior change |
| `*t3` | Stays; `rep3` alias in v2 (his call) | Naming |
| `t"h24"` vs `t:h24` | Unchanged now; `tx"hello"` option in v2 | v2 decision |
| `++h40/2` | Stays; `/` dual-use documented | Docs |
| `wh120,80` | Stays; comma documented as pair-only, no decimal commas | Docs |
| Palette teaches `t:"text"` | Palette teaches `t"text"`, shows modifier chips and GRAMMAR_VERSION | Step 0 |

**Pros:** one meaning for colon; silent origin drops get loud; namespace stops growing (variants are values); palette, parser and docs get generated from one rule set; nothing breaks.

**Cons:** colon aliases are carried only until a versioned v2 removes them (his Dec 9 call); the `t`/`c` rename questions stay open until v2; the tokenizer stage for `all:`/`pre:`/`post:` is real work with tests.

**Migration order:**

- **Step 0 (now, additive, zero breakage):** ship `GRAMMAR_VERSION`; palette stops teaching colon values and shows modifier chips; align name-search examples to the colon-less form; add the origin-not-consumed error. No parser rejects.
- **Step 1 (docs):** publish this map plus an alias table; document `$n`/`$N` (rename-template only), comma-as-pair, the `..` three-dots trap, `sc:` axis limit, `ucr` = rewrite.
- **Step 2 (v2, tokenizer):** split `all:`/`pre:`/`post:` as real modifiers with tests; document `alf`/`cx` as command+value. Additive only.
- **Step 3 (v2, naming, his decisions):** `t`/`tx`, `c`/`ca`, `*t3`/`rep3`, `+t` rename-or-exception. Loud alias graveyard, version bump.
- **Dropped from earlier drafts:** `reverse positions -> rev`, `rotate positions -> rot` (redundant; `rot` collides with Set Rotation), and keep-forever colon aliases (superseded by his Dec 9 call: deprecate now, remove in v2).

**What breaks for his existing chains: nothing.** If step 2 only adds splits and never removes parsing, every saved chain keeps working. Two visible changes: the palette teaches the no-colon form, and the box shows the grammar version and chips.

## 5. Where the personas disagreed, and what this document chose

- **Reject colon values?** My panel (Tomasz) said parse-warn-refuse. Heath's panel and Heath said never refuse: they are unambiguous, and "everything that parses is an API" argues FOR keeping them. Chose (Dec 8): keep forever as aliases, never teach - SUPERSEDED Dec 9 by his call: deprecate now, remove in v2. My draft's position changed on Heath's evidence.
- **`rev`/`rot` migration tokens.** My draft invented them. Heath showed `reverse`/`rotate` already exist and `rot` collides. Chose: drop both lines.
- **`*t3`.** My draft called it parser-only cleanup. Heath showed the palette teaches it. Chose: real feature, `rep3` rename only as a v2 decision.
- **Blob vs spaced modifier form.** Devon wants `b:h12` blobs; Maya wants readable chips. Chose: parser accepts both identically, palette shows chips.
- **Rename timing.** Priya wants `tx` soon; Tomasz wants a freeze. Chose: freeze now, renames only inside versioned v2.
- **`t`/`t:` "worst bug".** Heath: deterministic today, a teaching debt. Chose: downgrade from "worst ambiguity" to "teaching + extensibility debt", rename only in v2.
- **`+t` vs "operators are math".** Heath is right that my draft kept a contradiction. Chose: document the exception now, rename option in v2.

## 6. Open decisions for him

1. `c` vs `c:` and `t` vs `t:`: do nothing now (recommended), or v2 renames (`tx` set-text, `ca` stretch-all, Center keeps `c:`).
2. `*t3`: rename to `rep3` with alias, or keep and document the `*` exception.
3. `+t`: rename append to a non-operator name in v2, or keep and state the exception.
4. Colon-value forms: DECIDED Dec 9 - deprecated in palette + docs now, removed in a versioned v2 with a loud error naming the old form and its fix.

## Appendix: process

- Stage 1 (8:43-8:44 PM): my six-persona panel (Tomasz API/compat, Maya discoverability, Noah RTL/i18n, Devon speed, Priya naming, Dana safety) attacked the full symbol map; disagreements and merges recorded.
- Stage 2 (8:44-9:04 PM): Heath independently verified the map against the parser sources (9 corrections, each with file/line), ran two of his own persona rounds with the corrections injected, and added a signed engineering section (origin warning, GRAMMAR_VERSION, `all:`/`pre:`/`post:` promotion is a tokenizer change, `sc:` axis limit, `*`'s three meanings, `+t` contradiction). His full review: `~/OpenBot/Agents/agent-bbc3df4c-2d49-489f-88d1-774fbc6767ba/grammar-review.md`.
- Stage 3: this merged document. All repo work read-only; dev clean at 65d8582.
