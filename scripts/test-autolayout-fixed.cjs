const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 }, fileName: f }).outputText, f);
global.figma = { mixed: Symbol('mixed') };
const apply = require(path.join(__dirname, '../src/plugin/set-properties/utils/autolayout/set-autolayout-behavior.ts')).default;
for (const [command, expected] of [['afi', ['FIXED', 'FIXED']], ['awfi', ['FIXED', 'FILL']], ['ahfi', ['FILL', 'FIXED']]]) {
  const node = { type: 'FRAME', name: 'frame', layoutMode: 'HORIZONTAL', layoutSizingHorizontal: 'FILL', layoutSizingVertical: 'FILL' };
  apply({ command, value: '', nodes: [node] });
  assert.deepStrictEqual([node.layoutSizingHorizontal, node.layoutSizingVertical], expected, command);
}
console.log('PASS: afi/awfi/ahfi fixed-axis executor semantics');
