const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hotkey-invert-'));
execFileSync(path.join(root, 'node_modules/.bin/tsc'), [
  '--target', 'es2019', '--module', 'commonjs', '--strict', '--skipLibCheck',
  '--outDir', outDir, path.join(root, 'src/shared/invert-rgba.ts'),
], { stdio: 'inherit' });
const { invertRgbPreservingAlpha } = require(path.join(outDir, 'invert-rgba.js'));

const coordinatorOutDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hotkey-invert-coordinator-'));
execFileSync(path.join(root, 'node_modules/.bin/tsc'), [
  '--target', 'es2019', '--module', 'commonjs', '--strict', '--skipLibCheck',
  '--types', '@figma/plugin-typings',
  '--outDir', coordinatorOutDir, path.join(root, 'src/plugin/set-properties/utils/color/invert-image-fills.ts'),
], { stdio: 'inherit' });
const notifications = [];
const images = new Map();
let nextHash = 1;
global.figma = {
  mixed: Symbol('mixed'),
  notify: (message) => notifications.push(message),
  getImageByHash: (hash) => images.get(hash) || null,
  createImage: () => ({ hash: `inverted-${nextHash++}` }),
  ui: { postMessage: () => {} },
};
const coordinator = require(path.join(coordinatorOutDir, 'invert-image-fills.js'));

function image(hash, bytes = new Uint8Array([1, 2, 3])) {
  images.set(hash, { getBytesAsync: async () => bytes });
}
function imagePaint(hash, extra = {}) {
  return { type: 'IMAGE', imageHash: hash, scaleMode: 'CROP', opacity: 0.4, ...extra };
}
function respondWith(bytes = new Uint8Array([4, 5, 6])) {
  let postCount = 0;
  figma.ui.postMessage = (message) => {
    postCount++;
    setImmediate(() => coordinator.handleInvertImageResponse({ type: 'hotkey-invert-image-result', id: message.id, bytes }));
  };
  return () => postCount;
}

test('inverts RGB while preserving alpha and known pixels', () => {
  const pixels = new Uint8ClampedArray([0, 12, 255, 17, 32, 64, 128, 201]);
  invertRgbPreservingAlpha(pixels);
  assert.deepEqual([...pixels], [255, 243, 0, 17, 223, 191, 127, 201]);
});

test('rejects incomplete RGBA data', () => {
  assert.throws(() => invertRgbPreservingAlpha(new Uint8ClampedArray([1, 2, 3])), /complete pixels/);
});

test('coordinator completes asynchronously, preserves paint order, and updates multiple layers', async () => {
  notifications.length = 0;
  images.clear(); image('shared'); const postCount = respondWith();
  const solid = { type: 'SOLID', color: { r: 1, g: 0, b: 0 } };
  const gradient = { type: 'GRADIENT_LINEAR', gradientStops: [{ position: 0, color: { r: 0, g: 0, b: 0, a: 1 } }] };
  const stroke = { type: 'GRADIENT_RADIAL', gradientStops: [] };
  const metadata = { type: 'IMAGE', imageHash: 'shared', scaleMode: 'CROP', imageTransform: [[1, 0, 2], [0, 1, 3]], scalingFactor: 0.75, rotation: 90, filters: { exposure: 0.2 }, visible: false, opacity: 0.42, blendMode: 'MULTIPLY' };
  const first = { id: 'one', fills: [solid, gradient, metadata], strokes: [stroke] };
  const second = { id: 'two', fills: [imagePaint('shared')] };
  const unselected = { id: 'unselected', fills: [imagePaint('shared')], strokes: [stroke] };
  const result = await coordinator.invertImageFills([first, second]);
  assert.deepEqual(result, { layersChanged: 2, imageFillsChanged: 4, skippedImages: 0, failures: 0, skippedLayers: 0, failedLayers: 0, skippedPaints: 0, skipReasons: {} });
  assert.deepEqual(first.fills[0].color, { r: 0, g: 1, b: 1 });
  assert.deepEqual(first.fills[1].gradientStops[0].color, { r: 1, g: 1, b: 1, a: 1 });
  assert.equal(postCount(), 1, 'shared hash is sent to the UI once');
  assert.notEqual(first.fills[0], solid);
  assert.notEqual(first.fills[1], gradient);
  assert.deepEqual({ ...first.fills[2], imageHash: 'shared' }, metadata);
  assert.equal(first.strokes[0], stroke);
  assert.deepEqual(unselected, { id: 'unselected', fills: [imagePaint('shared')], strokes: [stroke] });
});

test('coordinator reports empty, no-image, null-image, and mixed selections honestly', async () => {
  notifications.length = 0;
  let result = await coordinator.invertImageFills([]);
  assert.deepEqual(result, { layersChanged: 0, imageFillsChanged: 0, skippedImages: 0, failures: 0, skippedLayers: 0, failedLayers: 0, skippedPaints: 0, skipReasons: {} });
  assert.match(notifications.at(-1), /no invertible image fills/);
  result = await coordinator.invertImageFills([{ id: 'solid', fills: [{ type: 'SOLID' }] }, { id: 'null', fills: [{ type: 'IMAGE', imageHash: null }] }, { id: 'mixed', fills: figma.mixed }]);
  assert.equal(result.skippedImages, 1);
  assert.equal(result.skippedLayers, 1);
  assert.match(notifications.at(-1), /1 image fill skipped; 1 layer unsupported or mixed/);
});

test('reports bound and unsupported paint skips without mutation', async () => {
  notifications.length = 0;
  const boundSolid = { type: 'SOLID', color: { r: 0.2, g: 0.3, b: 0.4 }, boundVariables: { color: { id: 'var' } } };
  const boundGradient = { type: 'GRADIENT_LINEAR', gradientStops: [], gradientTransform: [[1, 0, 0], [0, 1, 0]], boundVariables: { gradientStops: { id: 'var' } } };
  const boundImage = imagePaint('bound', { boundVariables: { imageHash: { id: 'var' } } });
  const unsupported = { type: 'PATTERN', patternType: 'IMAGE' };
  const node = { id: 'bound', fills: [boundSolid, boundGradient, boundImage, unsupported] };
  const before = JSON.stringify(node.fills);
  const result = await coordinator.invertImageFills([node]);
  assert.equal(result.layersChanged, 0);
  assert.equal(result.imageFillsChanged, 0);
  assert.equal(result.skippedPaints, 4);
  assert.equal(result.skipReasons['variable-bound-paint'], 3);
  assert.equal(result.skipReasons['unsupported-paint'], 1);
  assert.equal(result.skippedImages, 1);
  assert.equal(JSON.stringify(node.fills), before);
  assert.match(notifications.at(-1), /skipped/);
});

test('coordinator reports per-layer assignment failures honestly', async () => {
  notifications.length = 0;
  images.clear(); image('broken'); respondWith();
  const broken = { id: 'broken', fills: [imagePaint('broken')] };
  Object.defineProperty(broken, 'fills', { set: () => { throw new Error('read-only'); }, get: () => [imagePaint('broken')] });
  const result = await coordinator.invertImageFills([broken]);
  assert.equal(result.failedLayers, 1);
  assert.equal(result.imageFillsChanged, 0);
  assert.match(notifications.at(-1), /1 operation failed/);
});

test('coordinator reports UI errors and cleans up timed-out requests', async () => {
  images.clear(); image('error');
  figma.ui.postMessage = (message) => setImmediate(() => coordinator.handleInvertImageResponse({ type: 'hotkey-invert-image-result', id: message.id, error: 'decode failed' }));
  let result = await coordinator.invertImageFills([{ id: 'error', fills: [imagePaint('error')] }]);
  assert.equal(result.failures, 1);
  coordinator.setImageInvertResponseTimeoutForTests(5);
  figma.ui.postMessage = () => {};
  result = await coordinator.invertImageFills([{ id: 'timeout', fills: [imagePaint('error')] }]);
  assert.equal(result.failures, 1);
  coordinator.setImageInvertResponseTimeoutForTests(10000);
});

console.log('Focused image inversion harness passed: RGB/alpha, metadata, untouched paints, shared hashes.');
