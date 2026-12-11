const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true }, fileName: filename,
}).outputText, filename);

global.figma = {
  currentPage: { selection: [] },
  notify() {}, commitUndo() {},
  clientStorage: { getAsync: async () => [], setAsync: async () => undefined },
};

const parseParameters = require('../src/plugin/set-properties/parse-params.ts').default;
const setProperties = require('../src/plugin/set-properties/set-properties.ts').default;
const getSuggestions = require('../src/plugin/set-properties/suggestions.ts').default;
const { alignLayers } = require('../src/plugin/set-properties/utils/arrange/align.ts');
const { setGroupPosition } = require('../src/plugin/set-properties/utils/position/set-pos.ts');
const dockIn = require('../src/plugin/set-properties/utils/dock-with-constraints/dock-with-constraints.ts').default;
const dockOut = require('../src/plugin/set-properties/utils/dock-out-with-constraints/dock-out-with-constraints.ts').default;
const { flattenCommands, propList } = require('../src/plugin/set-properties/prop-list.ts');

function frame() { return { id: 'parent', type: 'FRAME', width: 400, height: 300, layoutMode: 'NONE' }; }
function node(id, parent, x, y, width = 40, height = 20) {
  return { id, name: id, type: 'RECTANGLE', parent, x, y, width, height, rotation: 0,
    constraints: { horizontal: 'MIN', vertical: 'MIN' }, resize(w, h) { this.width = w; this.height = h; } };
}

const parsed = (text) => parseParameters({ input: text });
assert.equal(parsed('xy24,40')[0].param, 'xy');
assert.equal(parsed('xy24,40')[0].value, '24,40');
assert.equal(parsed('each:h100')[0].modifierGroup.body, 'h100');
assert.equal(parsed('each:(h100 w50)')[0].modifierGroup.body, 'h100 w50');
assert.equal(parsed('each1..3:(h$$n)')[0].modifierGroup.start, 1);
assert.equal(parsed('sel:al')[0].modifierGroup.kind, 'sel');
assert.equal(parsed('c:(x24 y30)')[0].modifierGroup.kind, 'origin');
assert.throws(() => parsed('each(h100)'), /Invalid Value|Invalid Command/);
assert(getSuggestions({ query: 'each' }).some((item) => item.data === 'each:(h100 w50)'));
assert(getSuggestions({ query: 'sel:' }).some((item) => item.data === 'sel:xy24,40'));

const commands = Object.values(flattenCommands(propList, {}));
const dockShortcuts = ['dl', 'dr', 'dt', 'db', 'dtl', 'dtr', 'dbl', 'dbr', 'dol', 'dor', 'dot', 'dob', 'dotl', 'dotr', 'dobl', 'dobr'];
for (const shortcut of dockShortcuts) {
  const command = commands.find((item) => item.shortcut === shortcut);
  assert(command && command.hasValue === true, `${shortcut} must remain value-taking`);
  assert(parseParameters({ input: `${shortcut}24` }).some((item) => item.param === shortcut && item.value === '24'));
  assert(parseParameters({ input: `${shortcut}10%` }).some((item) => item.param === shortcut && item.value === '10%'));
}

(async () => {
  const parent = frame();
  const a = node('a', parent, 10, 20);
  const b = node('b', parent, 80, 90);
  figma.currentPage.selection = [a, b];
  await setProperties({ input: 'sel:xy24,40' });
  assert.deepStrictEqual([a.x, a.y, b.x, b.y], [24, 40, 94, 110]);

  await setProperties({ input: 'each:(h100 w50)' });
  assert.deepStrictEqual([a.width, a.height, b.width, b.height], [50, 100, 50, 100]);
  await setProperties({ input: 'each:(rename:"$n/$N/$name")' });
  assert.deepStrictEqual([a.name, b.name], ['1/2/a', '2/1/b']);
  a.height = 67; b.height = 83;
  await assert.rejects(() => setProperties({ input: 'h120 each:(h$i)' }), /\$i is retired/);
  assert.deepStrictEqual([a.height, b.height], [67, 83], 'retired loop variables must fail before any mutation');
  await assert.rejects(() => setProperties({ input: 'h120 each:(each:(h$i))' }), /\$i is retired/);
  assert.deepStrictEqual([a.height, b.height], [67, 83], 'nested retired loop variables must fail before any mutation');
  await assert.rejects(() => setProperties({ input: 'sel:(x5 rename:"x")' }), /sel does not support/);
  assert.deepStrictEqual([a.x, b.x], [24, 94], 'sel rejects non-geometry commands before mutation');
  await assert.rejects(() => setProperties({ input: 'each1..3:(rename:"$name")' }), /requires a selected-layer loop/);

  const one = node('one', parent, 0, 0);
  figma.currentPage.selection = [one];
  await setProperties({ input: 'c:(x24 y30)' });
  assert.deepStrictEqual([one.x, one.y], [4, 20]);

  const alignA = node('align-a', parent, 10, 10);
  const alignB = node('align-b', parent, 80, 50);
  alignLayers('al', [alignA, alignB]);
  assert.deepStrictEqual([alignA.x, alignB.x, alignA.constraints.horizontal, alignB.constraints.horizontal], [10, 10, 'MIN', 'MIN']);
  alignLayers('acm', [alignA, alignB]);
  assert.deepStrictEqual([alignA.constraints.horizontal, alignA.constraints.vertical], ['CENTER', 'CENTER']);
  const noConstraints = { id: 'unsupported', name: 'unsupported', type: 'RECTANGLE', parent, x: 77, y: 1, width: 10, height: 10, rotation: 0 };
  const alignedXBeforeUnsupported = alignA.x;
  assert.throws(() => alignLayers('al', [alignA, noConstraints]), /constraints are not available/);
  assert.equal(alignA.x, alignedXBeforeUnsupported, 'alignment preflight rejects unsupported nodes before changing sibling geometry');

  const docked = node('dock', parent, 0, 0);
  dockIn({ param: 'dr', value: '10%', nodes: [docked] });
  assert.deepStrictEqual([docked.x, docked.constraints.horizontal], [320, 'MAX']);
  dockOut({ param: 'dol', value: 'w*2', nodes: [docked] });
  assert.deepStrictEqual([docked.x, docked.constraints.horizontal], [-120, 'MIN']);

  const badA = node('bad-a', parent, 10, 10);
  const badParent = frame();
  badParent.layoutMode = 'HORIZONTAL';
  const badB = node('bad-b', badParent, 20, 20);
  assert.throws(() => setGroupPosition('xy', '30,30', [badA, badB]), /one coordinate space/);
  figma.currentPage.selection = [badA, badB];
  await assert.rejects(() => setProperties({ input: 'x5 sel:xy30,30' }), /one coordinate space/);
  assert.equal(badA.x, 10, 'unsupported shared movement must fail before any earlier command mutates');
  console.log(`PASS: modifier grammar, ${dockShortcuts.length} valued dock commands, shared movement, alignment pins, and dock values`);
})().catch((error) => { console.error(error); process.exitCode = 1; });
