// Guards a class of break that shipped once already: a command that takes no value
// silently starting to accept one. Two things are checked.
// 1. The exact set of value-less executable commands is pinned below. If a command
//    gains or loses value support, this fails until someone updates the list here on
//    purpose, so the change cannot slip through inside an unrelated commit.
// 2. For every one of them, a trailing plain number, percent, negative and pair must
//    be an error, not a silent action.
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
      fileName: filename,
    }).outputText,
    filename
  );

global.figma = new Proxy({}, { get: () => () => undefined });

const repo = path.join(__dirname, '..');
const { propList, flattenCommands } = require(path.join(repo, 'src/plugin/set-properties/prop-list.ts'));
const parseParameters = require(path.join(repo, 'src/plugin/set-properties/parse-params.ts')).default;

// Pinned on 2026-12-10 at dev f74f9d6. Update this list only when a command's value
// support changes on purpose, and say why in the commit message.
const EXPECTED_VALUELESS = [
  "aa",
  "ab",
  "abl",
  "abr",
  "ac",
  "acm",
  "afi",
  "ahfi",
  "al",
  "alf",
  "alfh",
  "alfv",
  "am",
  "ar",
  "at",
  "atl",
  "atr",
  "awfi",
  "ax",
  "ay",
  "back",
  "bwd",
  "c",
  "cc",
  "clip",
  "count",
  "countn",
  "cs",
  "cx",
  "cxbl",
  "cxbr",
  "cxc",
  "cxl",
  "cxr",
  "cxs",
  "cxtl",
  "cxtr",
  "cy",
  "cyb",
  "cyc",
  "cys",
  "cyt",
  "db",
  "dbl",
  "dbr",
  "dh",
  "dl",
  "dob",
  "dobl",
  "dobr",
  "dol",
  "dor",
  "dot",
  "dotl",
  "dotr",
  "dr",
  "dt",
  "dtl",
  "dtr",
  "dv",
  "esb",
  "esc",
  "escs",
  "ese",
  "esf",
  "esg",
  "esi",
  "esl",
  "esp",
  "esr",
  "ess",
  "est",
  "esv",
  "frame",
  "front",
  "fsb",
  "fsc",
  "fscs",
  "fse",
  "fsf",
  "fsg",
  "fsi",
  "fsl",
  "fsp",
  "fsr",
  "fss",
  "fst",
  "fsv",
  "fwd",
  "group",
  "hide",
  "inv",
  "lc",
  "lcr",
  "leaf",
  "lha",
  "lhp",
  "lhpx",
  "lock",
  "lsp",
  "lspx",
  "ncb",
  "nct",
  "ndv",
  "ne",
  "nf",
  "nl",
  "np",
  "npg",
  "nr",
  "ns",
  "nsd",
  "nse",
  "nsh",
  "nsr",
  "nst",
  "nt",
  "ntb",
  "nv",
  "rc",
  "reverse",
  "root",
  "rotate",
  "sac",
  "sai",
  "sao",
  "sela",
  "selb",
  "selc",
  "seli",
  "sell",
  "selns",
  "selp",
  "selps",
  "selr",
  "selt",
  "senr",
  "show",
  "smc",
  "swap",
  "swapf",
  "swapx",
  "swapy",
  "tc",
  "tcr",
  "tidy",
  "uc",
  "ucr",
  "ungroup",
  "unlock",
  "wf"
];

const TRAILING = ['5', '50%', '-5', '5,10'];
const catalog = Object.values(flattenCommands(propList, {}));
const valueless = catalog.filter((c) => c.action && c.hasValue === false);
const current = [...new Set(valueless.map((c) => c.shortcut))].sort();

if (current.length < 100) {
  console.error(`FAIL: only ${current.length} value-less executable commands found; the catalog did not load as expected`);
  process.exit(1);
}

const gained = current.filter((s) => !EXPECTED_VALUELESS.includes(s));
const lost = EXPECTED_VALUELESS.filter((s) => !current.includes(s));
if (gained.length || lost.length) {
  console.error('FAIL: the set of value-less commands changed');
  for (const s of gained) console.error(`  - ${s} takes no value any more? no: it is declared value-taking now`);
  for (const s of lost) console.error(`  - ${s} is no longer a value-less command in the catalog`);
  console.error('If this is intended, update EXPECTED_VALUELESS in this test deliberately, in its own commit.');
  process.exit(1);
}

const failures = [];
const collisions = [];

for (const shortcut of current) {
  for (const suffix of TRAILING) {
    const token = `${shortcut}${suffix}`;
    let parsed = null;
    let error = null;
    try {
      parsed = parseParameters({ shortcut: token });
    } catch (e) {
      error = e.message;
    }
    if (error) continue;
    const accepted = parsed.find((p) => p.param === shortcut && p.value !== '');
    if (accepted) failures.push(`${token} was accepted as "${shortcut}" with value "${accepted.value}"`);
    else collisions.push(`${token} parsed as ${parsed.map((p) => p.param || '(origin)').join(' ')} instead`);
  }
}

if (failures.length) {
  console.error(`FAIL: ${failures.length} value-less command(s) accepted a trailing value`);
  for (const f of failures) console.error(`  - ${f}`);
  console.error('If a command is meant to take a value now, set hasValue: true and update EXPECTED_VALUELESS here.');
  process.exit(1);
}

console.log(
  `PASS: ${current.length} value-less commands pinned, each rejecting a number, percent, negative and pair (${current.length * TRAILING.length} cases); ${collisions.length} token(s) resolve to a different command`
);
for (const c of collisions) console.log(`  note: ${c}`);
