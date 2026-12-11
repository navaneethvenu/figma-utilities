import { alignLayers } from '../src/plugin/set-properties/utils/arrange/align';
import applyAutolayout from '../src/plugin/set-properties/utils/autolayout/apply-autolayout';

type MockNode = any;
function frame(width = 400, height = 300): MockNode {
  return { id: 'frame', type: 'FRAME', layoutMode: 'NONE', width, height, children: [], parent: null };
}
function node(name: string, parent: MockNode, x: number, y: number, width = 100, height = 50, rotation = 0): MockNode {
  const n: MockNode = { id: name, type: 'RECTANGLE', name, parent, x, y, width, height, rotation, constraints: { horizontal: 'MIN', vertical: 'MIN' } };
  parent.children.push(n); return n;
}
let passed = 0;
function expect(actual: number, wanted: number, label: string) {
  if (Math.abs(actual - wanted) > 1e-9) { throw new Error(label + ': got ' + actual + ', wanted ' + wanted); }
  passed += 1; console.log('ok', label);
}
function expectThrow(fn: () => void, label: string) {
  try { fn(); } catch { passed += 1; console.log('ok', label); return; }
  throw new Error(label + ': expected an error');
}

// Single layer aligns to its parent frame, per axis.
const f1 = frame(); const a = node('a', f1, 37, 42);
alignLayers('al', [a]); expect(a.x, 0, 'single al -> parent left'); expect(a.y, 42, 'single al keeps y');
const f2 = frame(); const b = node('b', f2, 37, 42);
alignLayers('ar', [b]); expect(b.x, 300, 'single ar -> parent right'); expect(b.y, 42, 'single ar keeps y');
const f3 = frame(); const c = node('c', f3, 37, 42);
alignLayers('ac', [c]); expect(c.x, 150, 'single ac -> parent center');
const f4 = frame(); const d = node('d', f4, 37, 42);
alignLayers('at', [d]); expect(d.y, 0, 'single at -> parent top'); expect(d.x, 37, 'single at keeps x');
const f5 = frame(); const e = node('e', f5, 37, 42);
alignLayers('am', [e]); expect(e.y, 125, 'single am -> parent middle');
const f6 = frame(); const g = node('g', f6, 37, 42);
alignLayers('ab', [g]); expect(g.y, 250, 'single ab -> parent bottom');

// Multi-select behavior unchanged: align to the selection's own edges.
const f7 = frame(); const m1 = node('m1', f7, 10, 0); const m2 = node('m2', f7, 80, 5); const m3 = node('m3', f7, 200, 9);
alignLayers('al', [m1, m2, m3]); expect(m1.x, 10, 'multi al m1'); expect(m2.x, 10, 'multi al m2'); expect(m3.x, 10, 'multi al m3');
const f8 = frame(); const r1 = node('r1', f8, 10, 0); const r2 = node('r2', f8, 80, 5); const r3 = node('r3', f8, 200, 9);
alignLayers('ar', [r1, r2, r3]); expect(r1.x, 200, 'multi ar r1'); expect(r2.x, 200, 'multi ar r2'); expect(r3.x, 200, 'multi ar r3');

// Guards: auto-layout parent refused, rotation refused, mixed parents refused, empty refused. Nothing moves.
const f9 = frame(); f9.layoutMode = 'HORIZONTAL'; const h = node('h', f9, 37, 42);
expectThrow(() => alignLayers('al', [h]), 'auto-layout parent refused'); expect(h.x, 37, 'auto-layout unchanged');
const f10 = frame(); const rot = node('rot', f10, 37, 42, 100, 50, 15);
expectThrow(() => alignLayers('al', [rot]), 'rotated layer refused'); expect(rot.x, 37, 'rotation unchanged');
const f11 = frame(); const f12 = frame(); const x1 = node('x1', f11, 1, 1); const x2 = node('x2', f12, 2, 2);
expectThrow(() => alignLayers('al', [x1, x2]), 'mixed parents refused');
expectThrow(() => alignLayers('al', []), 'empty selection refused');

// Corners and center-both, single selection (aligns to the parent frame, 400x300, node 100x50).
const corners: Array<[string, number, number]> = [['atl', 0, 0], ['atr', 300, 0], ['abl', 0, 250], ['abr', 300, 250], ['acm', 150, 125]];
for (const [mode, wx, wy] of corners) {
  const fc = frame(); const nc = node(mode, fc, 37, 42);
  alignLayers(mode as any, [nc]); expect(nc.x, wx, 'single ' + mode + ' x'); expect(nc.y, wy, 'single ' + mode + ' y');
}
// Corners and center-both, multi selection (aligns to the selection bounds).
const mcorners: Array<[string, number, number]> = [['atl', 10, 0], ['atr', 200, 0], ['abl', 10, 9], ['abr', 200, 9], ['acm', 105, 4.5]];
for (const [mode, wx, wy] of mcorners) {
  const fm = frame(); const p1 = node('p1', fm, 10, 0); const p2 = node('p2', fm, 80, 5); const p3 = node('p3', fm, 200, 9);
  alignLayers(mode as any, [p1, p2, p3]);
  expect(p3.x, wx, 'multi ' + mode + ' p3 x'); expect(p3.y, wy, 'multi ' + mode + ' p3 y');
}

// alfh/alfv: forced direction beats inference; AUTO inference unchanged.
function expectEq(actual: string, wanted: string, label: string) {
  if (actual !== wanted) { throw new Error(label + ': got ' + actual + ', wanted ' + wanted); }
  passed += 1; console.log('ok', label);
}
function alChild(x: number, y: number, w = 100, h = 50): MockNode {
  return { id: 'c' + x + '-' + y, type: 'RECTANGLE', name: 'child', x, y, width: w, height: h, visible: true, locked: false };
}
function alContainer(children: MockNode[]): MockNode {
  return {
    id: 'albox', type: 'FRAME', name: 'albox', layoutMode: 'NONE', itemSpacing: 0,
    paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, width: 1000, height: 1000, children,
  };
}
// Vertical stack (uniform 50px gaps) forced horizontal.
const vstack = alContainer([alChild(0, 0), alChild(0, 100), alChild(0, 200)]);
applyAutolayout({ direction: 'HORIZONTAL', nodes: [vstack] });
expectEq(vstack.layoutMode, 'HORIZONTAL', 'alfh forces horizontal on a vertical stack');
// Horizontal row forced vertical.
const hrow = alContainer([alChild(0, 0), alChild(150, 0), alChild(300, 0)]);
applyAutolayout({ direction: 'VERTICAL', nodes: [hrow] });
expectEq(hrow.layoutMode, 'VERTICAL', 'alfv forces vertical on a horizontal row');
// AUTO inference unchanged: vertical stack still infers vertical, keeping the uniform gap as spacing.
const vauto = alContainer([alChild(0, 0), alChild(0, 100), alChild(0, 200)]);
applyAutolayout({ direction: 'AUTO', nodes: [vauto] });
expectEq(vauto.layoutMode, 'VERTICAL', 'alf still infers vertical');
expect(vauto.itemSpacing, 50, 'alf keeps the uniform gap as spacing');
// Single-child container: AUTO defaults vertical, forced horizontal wins.
const singleAuto = alContainer([alChild(10, 10)]);
applyAutolayout({ direction: 'AUTO', nodes: [singleAuto] });
expectEq(singleAuto.layoutMode, 'VERTICAL', 'single child AUTO defaults vertical');
const singleForced = alContainer([alChild(10, 10)]);
applyAutolayout({ direction: 'HORIZONTAL', nodes: [singleForced] });
expectEq(singleForced.layoutMode, 'HORIZONTAL', 'single child alfh forces horizontal');

console.log('align harness passed:', passed, 'checks');
