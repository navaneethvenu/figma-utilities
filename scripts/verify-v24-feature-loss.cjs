const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const prop = fs.readFileSync(path.join(root, 'src/plugin/set-properties/prop-list.ts'), 'utf8');
const parser = fs.readFileSync(path.join(root, 'src/plugin/set-properties/parse-params.ts'), 'utf8');
const required = [
  'fa', 'fi', 'fd', 'sa', 'al', 'ac', 'ar', 'at', 'am', 'ab',
  'front', 'fwd', 'back', 'bwd', 'dh', 'dv', 'inv',
  'lha', 'reverse', 'rotate',
];
for (const token of required) assert(prop.includes(`shortcut: '${token}'`), `missing integrated action ${token}`);
for (const token of ['upper', 'lower', 'sentence', 'title']) assert(!prop.includes(`shortcut: '${token}'`), `duplicate alias ${token} must stay removed`);
for (const token of ['ucr', 'lcr', 'tcr', 'senr', 'uc', 'lc', 'tc', 'smc']) assert(prop.includes(`shortcut: '${token}'`), `missing case command ${token}`);
for (const token of ['replace', 'replaceall', 'append', 'prepend', 'split']) assert(parser.includes(token), `missing parser family ${token}`);
assert(fs.readFileSync(path.join(root, 'src/plugin/set-properties/utils/text/apply-text-command.ts'), 'utf8').includes('applySplit'), 'split executor missing');
for (const file of [
  'src/plugin/set-properties/utils/autolayout/apply-autolayout.ts',
  'src/plugin/set-properties/utils/color/replace-stroke.ts',
  'src/plugin/set-properties/utils/create/create-node.ts',
  'src/plugin/set-properties/utils/text/set-text-format.ts',
]) assert(fs.existsSync(path.join(root, file)), `missing restored source ${file}`);
console.log(`PASS: ${required.length} prior built actions and text families retained`);
