const ts = require('typescript');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const baseline = 'v27';

// These exact V27 spelling changes belong to the approved v27 + x candidate.
// Keep this list narrow: every other executable V27 shortcut must remain live.
const approvedChanges = {
  DB: 'dob', DBL: 'dobl', DBR: 'dobr', DL: 'dol', DR: 'dor', DT: 'dot', DTL: 'dotl', DTR: 'dotr',
  tt: 'rc', upper: 'ucr', lower: 'lcr', sentence: 'senr', title: 'tcr',
};

function show(ref, file) {
  try { return execFileSync('git', ['show', `${ref}:${file}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); }
  catch { return ''; }
}
function text(node) { return node && (ts.isStringLiteral(node) ? node.text : ts.isIdentifier(node) ? node.text : null); }
function actions(source) {
  const file = ts.createSourceFile('prop-list.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const out = new Set();
  function visit(node) {
    if (ts.isObjectLiteralExpression(node)) {
      const props = new Map(node.properties.map((p) => [text(p.name), p]));
      const shortcut = text(props.get('shortcut')?.initializer);
      if (shortcut && props.has('action')) out.add(shortcut);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return [...out].sort();
}

const published = actions(show(baseline, 'src/plugin/set-properties/prop-list.ts'));
const current = actions(fs.readFileSync(path.join(root, 'src/plugin/set-properties/prop-list.ts'), 'utf8'));
const currentSet = new Set(current);
const invalidMappings = Object.entries(approvedChanges).filter(([oldName, replacement]) => !published.includes(oldName) || !currentSet.has(replacement));
const expected = published.map((shortcut) => approvedChanges[shortcut] ?? shortcut);
const missing = expected.filter((shortcut) => !currentSet.has(shortcut));
const unexpectedRemoval = missing.filter((shortcut) => !Object.values(approvedChanges).includes(shortcut));
const report = [
  '# Public release gate audit',
  '',
  `Published baseline: \`${baseline}\` (Version 27)`,
  'Candidate target: V27 plus the approved x renames/removals and additive y work.',
  '',
  'The gate checks that every published executable shortcut still has its unchanged spelling or its explicitly approved replacement. Additional candidate commands are allowed.',
  '',
  `Published executable actions: ${published.length}`,
  `Expected after approved x changes: ${expected.length}`,
  `Candidate executable actions: ${current.length}`,
  `Unexplained missing actions: ${unexpectedRemoval.length}`,
  unexpectedRemoval.length ? `Missing: ${unexpectedRemoval.map((x) => `\`${x}\``).join(', ')}` : 'Missing: none',
  '',
  '## Approved V27 spellings changed in x',
  '',
  ...Object.entries(approvedChanges).map(([oldName, replacement]) => `- \`${oldName}\` → \`${replacement}\``),
  '',
  invalidMappings.length ? `Invalid approved mapping(s): ${invalidMappings.map(([a, b]) => `${a} → ${b}`).join(', ')}` : 'All approved replacements are present.',
  '',
  unexpectedRemoval.length || invalidMappings.length ? 'BLOCKED: restore the missing published behavior or correct the explicit migration mapping.' : 'PASS: all V27 commands are present or explicitly mapped; no other published command was removed.',
];
if (process.argv.includes('--write')) fs.writeFileSync(path.join(root, 'review-work/public-release-gate.md'), report.join('\n') + '\n');
console.log(report.join('\n'));
if (unexpectedRemoval.length || invalidMappings.length) process.exitCode = 2;

for (const script of ['verify-parser-fixtures.cjs', 'test-split-rich-independent.cjs', 'test-modifier-grammar.cjs']) {
  try { execFileSync(process.execPath, [path.join(__dirname, script)], { cwd: root, env: { ...process.env, HOTKEY_ROOT: root }, stdio: 'inherit' }); }
  catch { process.exitCode = 2; }
}
