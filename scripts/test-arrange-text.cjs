const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'hotkey-arrange-'));
execFileSync(path.join(root, 'node_modules/.bin/tsc'), ['--target', 'es2022', '--module', 'commonjs', '--strict', '--skipLibCheck', '--types', '@figma/plugin-typings', '--outDir', out, path.join(root, 'src/plugin/set-properties/utils/arrange/reorder.ts'), path.join(root, 'src/plugin/utils/error.ts'), path.join(root, 'src/plugin/utils/errorType.ts')], { stdio: 'inherit' });
global.figma = { notify: (message) => { throw new Error(message); } };
const { arrangeLayers } = require(path.join(out, 'set-properties/utils/arrange/reorder.js'));
function parent(layoutMode = 'NONE') { const p = { layoutMode, children: [], insertChild(index, node) { const old = this.children.indexOf(node); if (old >= 0) this.children.splice(old, 1); this.children.splice(index, 0, node); node.parent = this; } }; return p; }
function node(id, x, width) { return { id, x, y: 0, width, height: 20, rotation: 0, parent: null }; }
function setup(ids) { const p = parent(); ids.forEach((id, index) => { const n = node(id, index * 40, id === 'A' ? 20 : id === 'B' ? 80 : 30); p.children.push(n); n.parent = p; }); return p; }
let p = setup(['A', 'B', 'C', 'D']); arrangeLayers('fwd', [p.children[0], p.children[1]]); assert.deepEqual(p.children.map((n) => n.id), ['C', 'A', 'B', 'D']);
p = setup(['A', 'B', 'C', 'D']); arrangeLayers('bwd', [p.children[1], p.children[2]]); assert.deepEqual(p.children.map((n) => n.id), ['B', 'C', 'A', 'D']);
p = setup(['A', 'B', 'C', 'D']); arrangeLayers('fwd', [p.children[0], p.children[2]]); assert.deepEqual(p.children.map((n) => n.id), ['B', 'A', 'D', 'C']); p = setup(['A', 'B', 'C', 'D']); arrangeLayers('bwd', [p.children[0], p.children[2]]); assert.deepEqual(p.children.map((n) => n.id), ['A', 'C', 'B', 'D']);
p = setup(['A', 'B', 'C']); arrangeLayers('front', [p.children[2], p.children[0]]); assert.deepEqual(p.children.map((n) => n.id), ['B', 'A', 'C']);
p = parent(); const a = node('A', 0, 20), b = node('B', 40, 80), c = node('C', 200, 30); [a, b, c].forEach((n) => { p.children.push(n); n.parent = p; }); arrangeLayers('dh', [a, b, c]); assert.equal(b.x, 70, 'unequal widths use equal edge gaps');
assert.throws(() => arrangeLayers('dh', [a, b, c].map((n) => { n.parent.layoutMode = 'HORIZONTAL'; return n; })), /Unsupported Property/); p = parent(); const rotated = node('R', 0, 20); rotated.rotation = 15; p.children.push(rotated); rotated.parent = p; assert.throws(() => arrangeLayers('dh', [rotated, a]), /Unsupported Property/);
p = parent(); const tidyA = node('A', 0, 0), tidyB = node('B', 80, 20), tidyC = node('C', 200, 40); [tidyA, tidyB, tidyC].forEach((n) => { p.children.push(n); n.parent = p; }); arrangeLayers('tidy', [tidyA, tidyB, tidyC]); assert.equal(tidyB.x, 100, 'tidy uses equal horizontal edge gaps');
p = parent(); const verticalA = node('A', 0, 0), verticalB = node('B', 40, 20), verticalC = node('C', 80, 40); verticalA.y = 0; verticalB.y = 100; verticalC.y = 260; [verticalA, verticalB, verticalC].forEach((n) => { p.children.push(n); n.parent = p; }); arrangeLayers('tidy', [verticalA, verticalB, verticalC]); assert.equal(verticalB.y, 130, 'tidy detects vertical layout');
assert.throws(() => arrangeLayers('tidy', [tidyA]), /Unsupported Property/); tidyA.locked = true; assert.throws(() => arrangeLayers('tidy', [tidyA, tidyB]), /Unsupported Property/);
console.log('Focused arrange tests passed: contiguous fwd/bwd, order-preserving front, unequal-width distribution.');
