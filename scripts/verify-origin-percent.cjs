// Standing gate: origin modifiers, percent values and origin+percent together.
// Runs in `prebuild` so every feature build re-checks these combinations. Mock nodes only, not native Figma.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const ts = require('typescript');

require.extensions['.ts'] = (mod, filename) =>
  mod._compile(
    ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
    filename
  );
const page = { type: 'PAGE' };
global.figma = {
  mixed: Symbol('mixed'),
  currentPage: page,
  notify() {},
  clientStorage: { getAsync: async () => [] },
};
const base = path.join(__dirname, '../src/plugin/set-properties/');
const parse = require(base + 'parse-params.ts').default;
const route = require(base + 'param-routing.ts').default;

const mk = (parent = { width: 400, height: 300 }) => ({
  type: 'RECTANGLE',
  x: 10,
  y: 20,
  width: 100,
  height: 50,
  parent,
  resize(w, h) {
    this.width = w;
    this.height = h;
  },
});
let pass = 0;
const test = (name, fn) => {
  fn instanceof Promise ? null : null;
  return Promise.resolve(fn()).then(() => {
    console.log('PASS', name);
    pass++;
  });
};
async function run(param, value, origin, node = mk()) {
  const matched = await route({ param, value, nodes: [node], origin });
  assert(matched, `${param} not routed`);
  return node;
}

(async () => {
  // Parsing: origin and percent tokens, alone and together.
  for (const input of ['x50%', 'y50%', 'xy50%,50%', 'c:x50%', 'tr:xy50%,50%', 'b:y100%', 'c:x200', 'c:w50%', 'c:wh80%,50%', 'tl:h25%', 'w50%', 'wh80%,50%'])
    await test('parse ' + input, () => assert.doesNotThrow(() => parse({ command: input })));
  for (const input of ['x50em', 'x50%%', 'c:x%', 'xy50%,'])
    await test('reject ' + input, () => assert.throws(() => parse({ command: input })));
  await test('origin token is flagged', () => {
    const parsed = parse({ command: 'c:x50%' });
    assert.deepStrictEqual(parsed.map((p) => [p.param, p.originModifier === true]), [['c:', true], ['x', false]]);
  });

  // x/y with percent: percent of parent, default origin is the layer's top left.
  await test('x50% left edge at half parent width', async () => assert.strictEqual((await run('x', '50%')).x, 200));
  await test('y50% top edge at half parent height', async () => assert.strictEqual((await run('y', '50%')).y, 150));
  await test('plain x unchanged', async () => assert.strictEqual((await run('x', '10')).x, 10));
  await test('plain negative x unchanged', async () => assert.strictEqual((await run('x', '-20')).x, -20));
  // Origin picks which layer point lands on the coordinate.
  await test('c:x50% centre at half width', async () => assert.strictEqual((await run('x', '50%', 'c')).x, 150));
  await test('r:x50% right edge at half width', async () => assert.strictEqual((await run('x', '50%', 'r')).x, 100));
  await test('c:y50% centre at half height', async () => assert.strictEqual((await run('y', '50%', 'c')).y, 125));
  await test('b:y100% bottom edge at parent bottom', async () => assert.strictEqual((await run('y', '100%', 'b')).y, 250));
  await test('c:x200 centre at 200px', async () => assert.strictEqual((await run('x', '200', 'c')).x, 150));
  await test('c:x-20 centre at -20px', async () => assert.strictEqual((await run('x', '-20', 'c')).x, -70));
  await test('c:xy50%,50% centres both axes', async () => {
    const n = await run('xy', '50%,50%', 'c');
    assert.deepStrictEqual([n.x, n.y], [150, 125]);
  });
  await test('tr:xy50%,50% top right corner on the point', async () => {
    const n = await run('xy', '50%,50%', 'tr');
    assert.deepStrictEqual([n.x, n.y], [100, 150]);
  });
  await test('xy single value applies to both axes', async () => {
    const n = await run('xy', '10');
    assert.deepStrictEqual([n.x, n.y], [10, 10]);
  });
  await test('x percent without parent fails closed', async () => {
    await assert.rejects(() => run('x', '50%', undefined, mk(null)), /Invalid Value/);
    await assert.rejects(() => run('x', '50%', undefined, mk(page)), /Invalid Value/);
  });
  await test('x px works without parent', async () => assert.strictEqual((await run('x', '30', 'c', mk(null))).x, -20));

  // Existing resize behaviour: origin anchors the resize, percent is of parent.
  await test('w50% percent of parent width', async () => assert.strictEqual((await run('w', '50%')).width, 200));
  await test('c:w50% keeps centre fixed', async () => {
    const n = await run('w', '50%', 'c');
    assert.deepStrictEqual([n.x, n.width], [-40, 200]);
  });
  await test('r:w50% keeps right edge fixed', async () => {
    const n = await run('w', '50%', 'r');
    assert.deepStrictEqual([n.x, n.width], [-90, 200]);
  });
  await test('c:wh80%,50% resizes by parent percent about the centre', async () => {
    const n = await run('wh', '80%,50%', 'c');
    assert.deepStrictEqual([n.x, n.y, n.width, n.height], [-100, -30, 320, 150]);
  });
  await test('h25% without origin leaves position', async () => {
    const n = await run('h', '25%');
    assert.deepStrictEqual([n.y, n.height], [20, 75]);
  });

  console.log('TOTAL', pass, 'origin/percent checks passed; mock nodes, not native Figma');
})().catch((e) => {
  console.error('FAIL', e && e.message ? e.message : e);
  process.exit(1);
});
