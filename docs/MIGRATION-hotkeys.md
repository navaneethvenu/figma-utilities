# Hotkey migration notes (dev, after Version 26 / Hotkey 4.0.0)

Old forms listed here stop working. Each one shows a one-line error that names the new form.

## Dock out: now lowercase

Case no longer carries meaning. Dock out gets a lowercase `do` prefix.

| Old | New | Error shown for the old form |
| --- | --- | --- |
| `D` | `do` | D is now do |
| `DL` | `dol` | DL is now dol |
| `DR` | `dor` | DR is now dor |
| `DT` | `dot` | DT is now dot |
| `DTL` | `dotl` | DTL is now dotl |
| `DTR` | `dotr` | DTR is now dotr |
| `DB` | `dob` | DB is now dob |
| `DBL` | `dobl` | DBL is now dobl |
| `DBR` | `dobr` | DBR is now dobr |

Dock in is unchanged: `dl dr dt dtl dtr db dbl dbr`. The new dock-out token is the dock-in token with `o` after the `d`.
Behaviour of each command is unchanged.

## Text case: tt family removed

The `uc lc tc smc` set already does this job. `rc` is new and resets case.

| Old | New | Error shown for the old form |
| --- | --- | --- |
| `ttupper`, `ttuppercase` | `uc` | ttupper is now uc |
| `ttlower`, `ttlowercase` | `lc` | ttlower is now lc |
| `tttitle` | `tc` | tttitle is now tc |
| `ttsmallcaps`, `ttsmall_caps` | `smc` | ttsmallcaps is now smc |
| `ttoriginal`, `ttnone` | `rc` | ttoriginal is now rc |
| `ttsmallcapsforced` | none (forced small caps is dropped) | ttsmallcapsforced is removed. Use smc |
| `tt` alone or any other `tt...` | `uc lc tc smc rc` | tt is removed. Use uc, lc, tc, smc or rc |

`rc` sets the text case back to the original. It changes only the style, not the characters.

## Text rewrite words removed (Dec 8)

| Old | New | Error shown for the old form |
| --- | --- | --- |
| `upper` | `ucr` | upper is now ucr |
| `lower` | `lcr` | lower is now lcr |
| `title` | `tcr` | title is now tcr |
| `sentence` | `senr` | sentence is now senr |

They ran the same character rewrite as the new forms.

## Moved, not removed

- `front fwd back bwd dh dv tidy` moved from the Swap group to a new Arrange group. The tokens are the same.
- Colon-value forms (`t:"x"`, `rename:"x"`, `split:`) are deprecated and gone from the palette and docs. They still parse in this version and are removed in the next grammar release.
