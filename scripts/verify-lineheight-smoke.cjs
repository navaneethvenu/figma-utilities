const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 }, fileName: filename }).outputText;
  module._compile(output, filename);
};

global.figma = {
  mixed: Symbol('mixed'),
  loadFontAsync: async () => undefined,
  notify: (message) => { throw new Error(`unexpected notification: ${message}`); },
  createText: () => ({ fontName: null, fontSize: 12, characters: '', get height() { return this.fontSize * 1.3; }, remove() {} }),
};

const setTextSpacing = require(path.join(__dirname, '../src/plugin/set-properties/utils/text/set-text-spacing.ts')).default;
const font = { family: 'Mock Sans', style: 'Regular' };

function node(lineHeight, fontSize = 10, fontName = font) {
  const n = {
    type: 'TEXT', name: 'smoke', characters: 'AB', lineHeight, fontSize, fontName,
    getRangeAllFontNames: () => [fontName],
    getStyledTextSegments: () => [{ start: 0, end: 2, fontName, fontSize, lineHeight: n.lineHeight }],
    setRangeLineHeight: (_start, _end, value) => { n.lineHeight = value; },
  };
  return n;
}

(async () => {
  const autoPercent = node({ unit: 'AUTO' });
  await setTextSpacing({ param: 'lhp', value: '', nodes: [autoPercent] });
  assert.deepStrictEqual(autoPercent.lineHeight, { value: 130, unit: 'PERCENT' });

  const mixed = node(figma.mixed, figma.mixed, figma.mixed);
  mixed.getStyledTextSegments = () => [
    { start: 0, end: 1, fontName: font, fontSize: 10, lineHeight: { unit: 'AUTO' } },
    { start: 1, end: 2, fontName: font, fontSize: 20, lineHeight: { value: 20, unit: 'PIXELS' } },
  ];
  await setTextSpacing({ param: 'lhp', value: '', nodes: [mixed] });
  assert.deepStrictEqual(mixed.lineHeight, { value: 100, unit: 'PERCENT' });

  const reset = node(figma.mixed, figma.mixed, figma.mixed);
  await setTextSpacing({ param: 'lha', value: '', nodes: [reset] });
  assert.deepStrictEqual(reset.lineHeight, { unit: 'AUTO' });
  console.log('Line-height focused smoke passed');
})().catch((error) => { console.error(error); process.exitCode = 1; });
