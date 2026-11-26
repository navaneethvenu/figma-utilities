const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 }, fileName: f }).outputText, f);
global.figma = { mixed: Symbol('mixed'), listAvailableFontsAsync: async () => [], loadFontAsync: async () => undefined };
const setTextFormat = require(path.join(__dirname, '../src/plugin/set-properties/utils/text/set-text-format.ts')).default;
const font = { family: 'Inter', style: 'Regular' };
function node() { return { type: 'TEXT', characters: 'Ab cD', textCase: 'ORIGINAL', fontSize: 12, fontName: font, getRangeAllFontNames: () => [font], setRangeTextCase(_s, _e, value) { this.textCase = value; }, setRangeFontSize(_s, _e, value) { this.fontSize = value; } }; }
(async () => {
  for (const [param, expected] of [['uc', 'UPPER'], ['lc', 'LOWER'], ['tc', 'TITLE'], ['smc', 'SMALL_CAPS']]) { const n = node(); const before = n.characters; await setTextFormat({ param, value: '', nodes: [n] }); assert.strictEqual(n.textCase, expected); assert.strictEqual(n.characters, before); }
  for (const [param, expected] of [['ucr', 'AB CD'], ['lcr', 'ab cd'], ['tcr', 'Ab Cd'], ['senr', 'Ab cd']]) { const n = node(); await setTextFormat({ param, value: '', nodes: [n] }); assert.strictEqual(n.characters, expected); assert.strictEqual(n.textCase, 'ORIGINAL'); }
  const sized = node(); await setTextFormat({ param: 'ts', value: '14', nodes: [sized] }); assert.strictEqual(sized.fontSize, 14);
  console.log('PASS: uc/lc/tc/smc styling, ucr/lcr/tcr/senr rewrites, and ts14 executor semantics');
})().catch((error) => { console.error(error); process.exitCode = 1; });
