const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const src = fs.readFileSync(path.join(__dirname, '../src/app/cursor-scope.ts'), 'utf8');
const m = { exports: {} };
new Function('module', 'exports', ts.transpileModule(src, { compilerOptions: { module: 'commonjs' } }).outputText)(m, m.exports);
const { hiddenSides } = m.exports;
const at = (q, marker) => hiddenSides(q.replace('|', ''), q.indexOf('|'));
const eq = (q, before, after) => assert.deepEqual(at(q), { before, after }, q);
// query: s#1A73E8 sw100 f#1A73E8
eq('|s#1A73E8 sw100 f#1A73E8', false, true);
eq('s#1|A73E8 sw100 f#1A73E8', false, true);
eq('s#1A73E8| sw100 f#1A73E8', false, true);
eq('s#1A73E8 |sw100 f#1A73E8', true, true);
eq('s#1A73E8 sw|100 f#1A73E8', true, true);
eq('s#1A73E8 sw100| f#1A73E8', true, true);
eq('s#1A73E8 sw100 |f#1A73E8', true, false);
eq('s#1A73E8 sw100 f#1A|73E8', true, false);
eq('s#1A73E8 sw100 f#1A73E8|', true, false);
// quoted word without spaces
eq('rename"hell$N" h100 |fill', true, false);
eq('|rename"hell$N" h100 fill', false, true);
eq('rename"hel|l$N" h100 fill', false, true);
eq('rename"hell$N" h1|00 fill', true, true);
eq('wh20|', false, false);
// origin piece typed apart from its command is one chip: no "…" for it
eq('tr: -h12| f#1A73E8', false, true);
eq('tr: -h1|2 f#1A73E8', false, true);
eq('tr:-h12| f#1A73E8', false, true);
eq('tr: -h12 f#1A|73E8', true, false);
eq('w100 tr: -h12|', true, false);
eq('w100 tr:| -h12', true, true);
// two origins in a row, another origin token, upper case: still one chip
eq('tl: tr: h12|', false, false);
eq('bl: -h12| f#1A73E8', false, true);
eq('TR: -h12| f#1A73E8', false, true);
// a digit after the origin is not merged (current behaviour): the origin counts as its own word
eq('tr: 12|', true, false);
console.log('PASS hidden sides');
