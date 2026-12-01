const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 }, fileName: f }).outputText, f);

// Minimal figma mock: a page with two frames, each with children.
function makeNode(type, name, parent) {
  const node = { id: Math.random().toString(36).slice(2), type, name, locked: false, visible: true, parent: null, children: [] };
  if (parent) { node.parent = parent; parent.children.push(node); }
  return node;
}
const page = { type: 'PAGE', children: [] };
const frameA = makeNode('FRAME', 'A', page);
const a1 = makeNode('RECTANGLE', 'a1', frameA);
const a2 = makeNode('RECTANGLE', 'a2', frameA);
const a3 = makeNode('RECTANGLE', 'a3', frameA);
const frameB = makeNode('FRAME', 'B', page);
const b1 = makeNode('RECTANGLE', 'b1', frameB);

const errors = [];
global.figma = {
  currentPage: page,
  notify: () => {},
  group: (nodes, parent, index) => {
    const g = { id: 'g1', type: 'GROUP', name: 'Group', locked: false, visible: true, parent, children: [] };
    for (const n of nodes) { n.parent = g; g.children.push(n); const i = parent.children.indexOf(n); if (i >= 0) parent.children.splice(i, 1); }
    parent.children.splice(Math.min(index, parent.children.length), 0, g);
    return g;
  },
  ungroup: (g) => {
    const parent = g.parent;
    const i = parent.children.indexOf(g);
    parent.children.splice(i, 1, ...g.children);
    for (const c of g.children) c.parent = parent;
    return g.children;
  },
};
page.selection = [];

// notifyError path: src/plugin/utils/error probably calls figma.notify; mock covers it.
const selectionOps = require(path.join(__dirname, '../src/plugin/set-properties/utils/selection/selection-ops.ts')).default;

// sela with empty selection -> top-level layers
page.selection = [];
selectionOps({ param: 'sela', nodes: [] });
assert.deepStrictEqual(page.selection, page.children, 'sela empty selects top-level');

// sela with a selection -> all siblings in the common parent
page.selection = [a1];
selectionOps({ param: 'sela', nodes: [a1] });
assert.deepStrictEqual(new Set(page.selection), new Set([a1, a2, a3]), 'sela selects siblings');

// group: same parent -> one group, selection becomes the group
page.selection = [a1, a2];
selectionOps({ param: 'group', nodes: [a1, a2] });
assert.strictEqual(page.selection.length, 1);
assert.strictEqual(page.selection[0].type, 'GROUP');
assert.strictEqual(page.selection[0].children.length, 2);

// ungroup: the group frees its children
const g = page.selection[0];
selectionOps({ param: 'ungroup', nodes: [g] });
assert.strictEqual(frameA.children.includes(g), false);
assert.ok(page.selection.includes(a1) && page.selection.includes(a2));

// group refusal across parents: notifyError throws, nothing moves
const beforeA = frameA.children.slice(), beforeB = frameB.children.slice();
assert.throws(() => selectionOps({ param: 'group', nodes: [a1, b1] }), /different containers/, 'cross-parent group refuses via notifyError throw');
assert.deepStrictEqual(frameA.children, beforeA, 'cross-parent group refuses: frameA unchanged');
assert.deepStrictEqual(frameB.children, beforeB, 'cross-parent group refuses: frameB unchanged');

// lock/unlock, hide/show
selectionOps({ param: 'lock', nodes: [a1, a2] });
assert.ok(a1.locked && a2.locked);
selectionOps({ param: 'unlock', nodes: [a1] });
assert.ok(!a1.locked && a2.locked);
selectionOps({ param: 'hide', nodes: [a3] });
assert.strictEqual(a3.visible, false);
selectionOps({ param: 'show', nodes: [a3] });
assert.strictEqual(a3.visible, true);

// rename single
selectionOps({ param: 'rename:"Hero"', nodes: [a1] });
assert.strictEqual(a1.name, 'Hero');
// rename multi with $n
selectionOps({ param: 'rename:"btn $n"', nodes: [a2, a3] });
assert.strictEqual(a2.name, 'btn 1');
assert.strictEqual(a3.name, 'btn 2');
// rename multi with $N: selection order is first to last, so the first gets the highest number
selectionOps({ param: 'rename:"card $N"', nodes: [a1, a2, a3] });
assert.deepStrictEqual([a1.name, a2.name, a3.name], ['card 3', 'card 2', 'card 1']);
// mixed $n and $N use the same selection order
selectionOps({ param: 'rename:"row $n of $N"', nodes: [a1, a2, a3] });
assert.deepStrictEqual([a1.name, a2.name, a3.name], ['row 1 of 3', 'row 2 of 2', 'row 3 of 1']);
// one layer gets 1 from either token
selectionOps({ param: 'rename:"single $n-$N"', nodes: [a1] });
assert.strictEqual(a1.name, 'single 1-1');
// rename multi without $n: every layer gets exactly the name, no numbering
selectionOps({ param: 'rename:"Card"', nodes: [a2, a3] });
assert.strictEqual(a2.name, 'Card');
assert.strictEqual(a3.name, 'Card');
// rename via separated value
selectionOps({ param: 'rename', value: 'via-value', nodes: [b1] });
assert.strictEqual(b1.name, 'via-value');

// rename through the real parser: quoted template must reach selectionOps as param+value, not fail numeric validation
{
  const parseParameters = require('../src/plugin/set-properties/parse-params.ts').default;
  const parsed = parseParameters({ parameters: 'rename:"smoke test $n"' });
  assert.strictEqual(parsed.length, 1);
  assert.strictEqual(parsed[0].param, 'rename');
  selectionOps({ param: parsed[0].param, value: parsed[0].value, nodes: [a2, a3] });
  assert.deepStrictEqual([a2.name, a3.name], ['smoke test 1', 'smoke test 2']);
  assert.throws(() => parseParameters({ parameters: 'rename100' }));
}

console.log('PASS: selection-ops sela/group/ungroup/lock/unlock/hide/show/rename incl. cross-parent refusal exact-name multi rename and forward/reverse numbering');
console.log('Boundary: rename numbering follows the supplied selection array order; native Figma selection ordering and group index behavior remain for the idle-window native check.');
