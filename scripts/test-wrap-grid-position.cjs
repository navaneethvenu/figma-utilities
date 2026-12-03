const assert = require('assert');
const fs = require('fs');
const ts = require('typescript');
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 }, fileName: f }).outputText, f);
const root = require('path').resolve(__dirname, '..');

// Mock of a grid parent: a child that is inserted lands in the first free cell, like Figma.
let uid = 0;
function node(type, props = {}) {
  const n = { id: `n${uid++}`, type, name: type, x: 0, y: 0, width: 10, height: 10, absoluteTransform: [[1, 0, 0], [0, 1, 0]], parent: null, children: [], ...props };
  n.resize = (w, h) => { n.width = w; n.height = h; };
  n.resizeWithoutConstraints = n.resize;
  if (type !== 'GROUP') {
    n.gridRowAnchorIndex = 0; n.gridColumnAnchorIndex = 0; n.gridRowSpan = 1; n.gridColumnSpan = 1;
    n.setGridChildPosition = (r, c) => {
      const clash = n.parent && n.parent.children.some((o) => o !== n && o.gridRowAnchorIndex === r && o.gridColumnAnchorIndex === c);
      if (clash) throw new Error('cell taken');
      n.gridRowAnchorIndex = r; n.gridColumnAnchorIndex = c;
    };
  }
  const detach = (child) => { if (child.parent) child.parent.children.splice(child.parent.children.indexOf(child), 1); };
  const place = (child) => {
    child.parent = n;
    if (n.layoutMode === 'GRID' && child.setGridChildPosition) {
      for (let r = 0; r < n.gridRowCount; r += 1) for (let c = 0; c < n.gridColumnCount; c += 1) {
        if (!n.children.some((o) => o !== child && o.gridRowAnchorIndex === r && o.gridColumnAnchorIndex === c)) { child.gridRowAnchorIndex = r; child.gridColumnAnchorIndex = c; return; }
      }
    }
  };
  n.insertChild = (i, child) => { detach(child); n.children.splice(i, 0, child); place(child); };
  n.appendChild = (child) => { detach(child); n.children.push(child); place(child); };
  return n;
}
const page = node('PAGE');
const grid = node('FRAME', { layoutMode: 'GRID', gridRowCount: 3, gridColumnCount: 3 });
page.appendChild(grid);
function cell(n, r, c, rs = 1, cs = 1) { n.gridRowAnchorIndex = r; n.gridColumnAnchorIndex = c; n.gridRowSpan = rs; n.gridColumnSpan = cs; }
const a = node('RECTANGLE'); const b = node('RECTANGLE'); const c = node('RECTANGLE');
[a, b, c].forEach((n) => grid.children.push(n) && (n.parent = grid));
cell(a, 0, 0); cell(b, 1, 1, 1, 2); cell(c, 2, 2);

global.figma = {
  currentPage: page,
  notify: () => {},
  createFrame: () => node('FRAME', { layoutMode: 'NONE' }),
  group: (nodes, parent, index) => {
    const g = node('GROUP');
    nodes.forEach((n) => { n.parent.children.splice(n.parent.children.indexOf(n), 1); n.parent = g; g.children.push(n); });
    parent.children.splice(index, 0, g);
    g.parent = parent;
    // a group in a grid is placed in the next free cell too
    g.setGridChildPosition = (r, cc) => { g.gridRowAnchorIndex = r; g.gridColumnAnchorIndex = cc; };
    g.gridRowAnchorIndex = 2; g.gridColumnAnchorIndex = 0; g.gridRowSpan = 1; g.gridColumnSpan = 1;
    return g;
  },
};
console.error = () => {};

const wrapInFrame = require(`${root}/src/plugin/set-properties/utils/wrap/wrap-in-frame.ts`).default;
const before = grid.children.indexOf(b);
wrapInFrame({ nodes: [b] });
const wrapper = grid.children[before];
assert.equal(wrapper.type, 'FRAME', 'wrapper takes the index of the wrapped layer');
assert.equal(wrapper.children[0], b, 'layer is inside the wrapper');
assert.deepEqual([wrapper.gridRowAnchorIndex, wrapper.gridColumnAnchorIndex, wrapper.gridRowSpan, wrapper.gridColumnSpan], [1, 1, 1, 2], 'wrapper keeps grid cell and spans');
wrapInFrame({ nodes: [a] });
const wa = grid.children[0];
assert.deepEqual([wa.gridRowAnchorIndex, wa.gridColumnAnchorIndex], [0, 0], 'first cell kept');

const ops = require(`${root}/src/plugin/set-properties/utils/selection/selection-ops.ts`).default;
const d = node('RECTANGLE'); grid.appendChild(d); cell(d, 0, 2);
const e = node('RECTANGLE'); grid.appendChild(e); cell(e, 1, 0);
ops({ param: 'group', nodes: [d, e] });
const g = grid.children.find((n) => n.type === 'GROUP');
assert.deepEqual([g.gridRowAnchorIndex, g.gridColumnAnchorIndex, g.gridRowSpan, g.gridColumnSpan], [0, 0, 2, 3], 'group covers the cells of its layers');
const f = node('RECTANGLE'); grid.appendChild(f); cell(f, 2, 0);
ops({ param: 'frame', nodes: [f] });
const fr = grid.children.find((n) => n.type === 'FRAME' && n.children[0] === f);
assert.deepEqual([fr.gridRowAnchorIndex, fr.gridColumnAnchorIndex], [2, 0], 'frame keeps the cell');
// outside a grid nothing changes
const plain = node('FRAME', { layoutMode: 'NONE' }); page.appendChild(plain);
const p1 = node('RECTANGLE'); plain.appendChild(p1);
wrapInFrame({ nodes: [p1] });
assert.equal(plain.children[0].children[0], p1, 'non-grid parents still wrap');
console.log('wrap grid position: PASS');
