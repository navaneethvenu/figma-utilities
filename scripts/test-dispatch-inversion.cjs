const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  module._compile(output, filename);
};

const notifications = [];
const node = {
  id: 'dispatch-inv',
  type: 'RECTANGLE',
  fills: [
    { type: 'SOLID', color: { r: 0.2, g: 0.4, b: 0.6 }, opacity: 0.5 },
    { type: 'GRADIENT_LINEAR', gradientStops: [{ position: 0, color: { r: 0.1, g: 0.2, b: 0.3 } }], gradientTransform: [[1, 0, 0], [0, 1, 0]] },
  ],
};
global.__html__ = '';
global.figma = {
  mixed: Symbol('mixed'),
  notify: (message) => notifications.push(message),
  showUI: () => {},
  currentPage: { selection: [node] },
  clientStorage: { getAsync: async () => [], setAsync: async () => {} },
  ui: { postMessage: () => {} },
  getImageByHash: () => null,
  commitUndo: () => undefined,
};

const setProperties = require(path.resolve(__dirname, '../src/plugin/set-properties/set-properties.ts')).default;

(async () => {
  await setProperties({ command: 'inv' });
  assert.deepEqual(node.fills[0].color, { r: 0.8, g: 0.6, b: 0.4 });
  assert.deepEqual(node.fills[1].gradientStops[0].color, { r: 0.9, g: 0.8, b: 0.7 });
  assert.equal(notifications.at(-1), 'Invert fills: inverted 2 fills on 1 layer.');
  console.log('Dispatch inversion passed: parser -> routing -> inv action -> static paint mutation.');
})().catch((error) => { console.error(error); process.exitCode = 1; });
