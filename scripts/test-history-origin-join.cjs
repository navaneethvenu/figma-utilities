const { execSync } = require('child_process');
const out = '/private/tmp/hotkey-history-origin-test';
execSync(`rm -rf ${out} && tsc src/plugin/set-properties/history-format.ts --outDir ${out} --module commonjs --target es2019 --skipLibCheck`, { stdio: 'inherit' });
const { historyEntryToCommand } = require(`${out}/history-format.js`);
const p = (raw) => ({ param: raw, value: '', raw });
const cases = [
  [[p('t:'), p('-h12')], 't:-h12'],
  [[p('tl:'), p('w120')], 'tl:w120'],
  [[p('fit'), p('y100'), p('f#1A73E8')], 'fit y100 f#1A73E8'],
  [[p('c:'), p('++h40/2'), p('wf')], 'c:++h40/2 wf'],
  [[p('wf'), p('t:'), p('-h32')], 'wf t:-h32'],
  [[p('t:')], 't:'],
  [[{ param: 'w', value: '100' }], 'w100'],
];
let bad = 0;
for (const [entry, want] of cases) {
  const got = historyEntryToCommand(entry);
  if (got !== want) { bad++; console.log('FAIL', JSON.stringify(got), 'want', JSON.stringify(want)); }
}
if (bad) process.exit(1);
console.log('PASS history-origin-join');
