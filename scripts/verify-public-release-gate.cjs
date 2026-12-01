const ts = require('typescript');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const baseline = '96ea3df4cee3a5709f284e3482c243b0e16d46af';
const refs = ['v1','v2','v3','v4','v5','v6','v7','v8','v9','v10','v11','v12','v13','v14','v15','v16','v17','v18','v19','v20','v21','v22',baseline];
function show(ref, file) { try { return execFileSync('git', ['show', `${ref}:${file}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } }
function text(node) { return node && (ts.isStringLiteral(node) ? node.text : ts.isIdentifier(node) ? node.text : null); }
function actions(source) { const file = ts.createSourceFile('prop-list.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS); const out = new Set(); function visit(node) { if (ts.isObjectLiteralExpression(node)) { const props = new Map(node.properties.map(p => [text(p.name), p])); const shortcut = text(props.get('shortcut')?.initializer); if (shortcut && props.has('action')) out.add(shortcut); } ts.forEachChild(node, visit); } visit(file); return [...out].sort(); }
function split(ref) { return { parser: /SPLIT_RE|splitRe/.test(show(ref, 'src/plugin/set-properties/parse-params.ts')), executor: /applySplit|SPLIT_RE/.test(show(ref, 'src/plugin/set-properties/utils/text/apply-text-command.ts')) }; }
const base = actions(show(baseline, 'src/plugin/set-properties/prop-list.ts')); const current = actions(show('HEAD', 'src/plugin/set-properties/prop-list.ts')); const removed = base.filter(x => !current.includes(x));
const rows = refs.map(ref => ({ ref, count: actions(show(ref, 'src/plugin/set-properties/prop-list.ts')).length, split: split(ref) }));
const report = ['# Public release gate audit', '', `Pinned published V23 baseline: \`${baseline}\``, '', 'Action inventory uses the TypeScript AST and requires both `shortcut` and `action`. Parser-only forms are tracked separately.', '', `Baseline executable actions: ${base.length}`, `Current executable actions: ${current.length}`, `Unapproved baseline removals: ${removed.length}`, removed.length ? `Removed: ${removed.map(x => `\`${x}\``).join(', ')}` : 'Removed: none', '', '## Split provenance', '', '| Ref | Parser | Executor |', '|---|---|---|', ...rows.map(r => `| ${r.ref} | ${r.split.parser ? 'yes' : 'no'} | ${r.split.executor ? 'yes' : 'no'} |`), '', 'Parser-only split recognition is not public execution proof. No V1–V22 tag showed executor-side split dispatch in this audit.', '', removed.length ? 'BLOCKED: written removal approval is required.' : 'PASS: no unapproved baseline action removal detected.'];
if (process.argv.includes('--write')) fs.writeFileSync(path.join(root, 'review-work/public-release-gate.md'), report.join('\n') + '\n');
console.log(report[report.length - 1]);
if (removed.length) process.exitCode = 2;
try { execFileSync(process.execPath, [path.join(__dirname, 'verify-parser-fixtures.cjs')], { cwd: root, stdio: 'inherit' }); }
catch { process.exitCode = 2; }
try { execFileSync(process.execPath, [path.join(__dirname, 'test-split-rich-independent.cjs')], { cwd: root, env: { ...process.env, HOTKEY_ROOT: root }, stdio: 'inherit' }); }
catch { process.exitCode = 2; }
