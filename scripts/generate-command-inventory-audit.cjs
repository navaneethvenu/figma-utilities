const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const refs = ['v1','v2','v3','v4','v5','v6','v7','v8','v9','v11','v12','v13','v14','v15','v16','v17','v18','v19','v20','v21','v22','c36660cf9d373532404a083e2720255d143d51a9','8b1539e'];
function source(ref) { try { return execFileSync('git', ['show', `${ref}:src/plugin/set-properties/prop-list.ts`], { cwd: root, encoding: 'utf8' }); } catch { return ''; } }
function inventory(text) {
  const out = new Set();
  const re = /shortcut\s*:\s*['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(text))) {
    const tail = text.slice(m.index, m.index + 800);
    if (/\baction\s*[:(]/.test(tail)) out.add(m[1]);
  }
  return [...out].sort();
}
const current = inventory(source('HEAD'));
const currentSet = new Set(current);
const rows = refs.map((ref) => { const commands = inventory(source(ref)); return { ref, count: commands.length, commands, missingFromCurrent: commands.filter((x) => !currentSet.has(x)) }; });
const intentional = new Set(['fs']);
const union = [...new Set(rows.flatMap((r) => r.commands))].sort();
const missing = union.filter((x) => !currentSet.has(x));
const report = ['# Version24 command inventory audit', '', 'Generated from historical `prop-list.ts` action entries. Group containers and parser-only text forms are excluded by requiring a nearby action property.', '', `Current candidate: HEAD (${current.length} executable shortcut entries)`, '', 'Intentional migration recorded in source/history: `fs14` was replaced by `ts14`; the bare `fs` filter remains a distinct selection command. No historical shortcut is restored by this audit.', '', '## Per-reference inventories', ''];
for (const row of rows) report.push(`### ${row.ref} (${row.count})\n\`${row.commands.join('`, `')}\`\n\nMissing from current: ${row.missingFromCurrent.length ? row.missingFromCurrent.map((x) => `\`${x}\``).join(', ') : 'none'}\n`);
report.push('## Union missing from current', '', missing.length ? missing.map((x) => `- \`${x}\`${intentional.has(x) ? ' intentional migration, do not restore silently' : ''}`).join('\n') : '- none');
fs.writeFileSync(path.join(root, 'review-work/version24-command-inventory-audit.md'), report.join('\n') + '\n');
fs.writeFileSync(path.join(root, 'review-work/version24-command-inventory-audit.json'), JSON.stringify({ generatedFrom: refs, current: { ref: 'HEAD', count: current.length, commands: current }, references: rows, unionMissingFromCurrent: missing, intentionalMigrations: [...intentional] }, null, 2) + '\n');
console.log(`Wrote audit for ${rows.length} refs; current=${current.length}; unionMissing=${missing.length}`);
