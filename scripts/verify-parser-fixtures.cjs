const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ts = require('typescript');

const root = path.join(__dirname, '..');
const baseline = '96ea3df4cee3a5709f284e3482c243b0e16d46af';
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'hotkey-v23-parser-'));
const archive = execFileSync('git', ['archive', '--format=tar', baseline, 'src/plugin'], { cwd: root });
execFileSync('tar', ['-xf', '-', '-C', temp], { input: archive });
require.extensions['.ts'] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }, fileName: filename }).outputText, filename);
global.figma = new Proxy({ mixed: Symbol('mixed'), currentPage: { selection: [], selectedTextRange: null }, clientStorage: { getAsync: async () => null, setAsync: async () => {} }, notify() {}, commitUndo() {}, loadFontAsync: async () => {} }, { get: (target, key) => key in target ? target[key] : (() => undefined) });
function loadParser(base) { return require(path.join(base, 'src/plugin/set-properties/parse-params.ts')).default; }
const oldParse = loadParser(temp);
const newParse = loadParser(root);
function parse(parser, token) {
  try {
    const value = parser({ fixture: token });
    return { ok: true, value: JSON.parse(JSON.stringify(value, (key, item) => key === 'raw' ? undefined : item)) };
  }
  catch (error) { return { ok: false, error: String(error.message || error) }; }
}
const legacy = [
  'w12', 'h24', 'x10', 'y20', 'b:h12', 'c:++h40/2', 'w12 h24', 'w10..50', '++w10..20+2',
  'sc:w10..50', '+w10', '-h24',
];
for (const token of legacy) assert.deepStrictEqual(parse(newParse, token), parse(oldParse, token), `published parser changed: ${token}`);
for (const token of ['t:"hello"', 'replace:"a"=>"b"', 'replaceall:"a"=>"b"', 'append:"x"', 'prepend:"x"', 'split', 'split:","', 'ts14']) {
  const result = parse(newParse, token); assert.strictEqual(result.ok, true, `candidate parser rejected ${token}`);
}
assert.strictEqual(parse(newParse, 'fs14').ok, false, 'removed fs14 must remain rejected');

// Exercise the real candidate executor dispatch for representative parser-driven commands.
const setProperties = require(path.join(root, 'src/plugin/set-properties/set-properties.ts')).default;
const node = { type: 'TEXT', name: 'fixture', characters: 'hello', fontSize: 12, textCase: 'ORIGINAL', fontName: { family: 'Inter', style: 'Regular' },
  getRangeAllFontNames: () => [{ family: 'Inter', style: 'Regular' }], getStyledTextSegments: () => [{ start: 0, end: 5, fontName: { family: 'Inter', style: 'Regular' }, fontSize: 12, textCase: 'ORIGINAL' }],
  setRangeFontSize: (_s, _e, value) => { node.fontSize = value; }, setRangeTextCase: (_s, _e, value) => { node.textCase = value; } };
figma.currentPage.selection = [node];
(async () => {
  await setProperties({ fixture: 'ts14' }); assert.strictEqual(node.fontSize, 14, 'ts14 executor dispatch failed');
  await setProperties({ fixture: 'uc' }); assert.strictEqual(node.textCase, 'UPPER', 'uc executor dispatch failed');
console.log(`PASS: ${legacy.length} baseline parser fixtures equivalent, 8 candidate-only parser fixtures, and 2 executor dispatch assertions`);
})().catch((error) => { console.error(error); process.exitCode = 1; });
