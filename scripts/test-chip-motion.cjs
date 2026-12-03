const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'hotkey-chip-motion-'));
execFileSync(path.join(root, 'node_modules/.bin/tsc'), [
  '--target', 'es2022', '--module', 'commonjs', '--strict', '--skipLibCheck', '--lib', 'es2022,dom',
  '--outDir', out, path.join(root, 'src/app/chip-motion.ts'),
], { stdio: 'inherit' });
const m = require(path.join(out, 'chip-motion.js'));

// Smoother timing, one ease-out curve.
assert.equal(m.CHIP_MOVE_MS, 160);
assert.equal(m.CHIP_FADE_MS, 100);
assert.equal(m.CHIP_EASE, 'cubic-bezier(0.2, 0, 0, 1)');
assert(m.CHIP_FADE_MS < m.CHIP_MOVE_MS, 'fade ends before the move, blur ends with the move');

// Cursor word moves from "selns" (middle of … selns …) to the last word.
const start = m.reconcileChips([], ['…', 'selns', '…']).map((c) => ({ ...c, entering: false }));
const next = m.reconcileChips(start, ['…', 'f#1A73E8']);
const byId = Object.fromEntries(next.map((c) => [c.id + (c.leaving ? ':leaving' : ''), c]));
assert.equal(next.map((c) => c.text).join('|'), '…|selns|…|f#1A73E8', 'leaving chips stay in place until they shrink out');
assert(byId['f#1A73E8:0'].entering && byId['f#1A73E8:0'].end, 'new last chip enters and is an end chip');
assert(byId['selns:0:leaving'].leaving, 'old middle chip leaves');
assert(byId['…:end:leaving'].leaving, 'old trailing … leaves');
assert(!byId['…:start'].entering && !byId['…:start'].leaving, 'leading … stays put');
assert.equal(next.filter((c) => !c.leaving).length, 2);

// End chips never start from zero width, middle chips do.
const endStart = m.enterKeyframes(true, 80)[0];
const midStart = m.enterKeyframes(false, 80)[0];
assert.equal(endStart.maxWidth, `${m.END_CHIP_MIN_PX}px`);
assert(m.END_CHIP_MIN_PX > 0, 'end chip keeps padding and border at the start');
assert.equal(endStart.paddingLeft, '4px');
assert.equal(midStart.maxWidth, '0px');
assert.equal(midStart.paddingLeft, '0px');
assert.equal(m.enterKeyframes(true, 80)[1].maxWidth, '80px');
assert.equal(m.leaveKeyframes(80)[1].maxWidth, '0px', 'leaving chips close up fully so the row does not jump');

// Long travel gets a longer move so the row does not jump.
assert.equal(m.moveDuration(0), 160);
assert.equal(m.moveDuration(100), 160);
assert.equal(m.moveDuration(200), 240);
assert.equal(m.moveDuration(5000), 240);

// Only the cursor-move case animates; typing remounts nothing and stays still.
const app = fs.readFileSync(path.join(root, 'src/app/components/App.tsx'), 'utf8');
assert(app.includes('<ChipRow tokens='), 'typing rows render chips through ChipRow');
assert(app.includes('motionUntil.current = performance.now() + 400') && app.includes('e.currentTarget.value === query'), 'chips animate only when the cursor moved and the text did not change');
assert(app.includes('motionUntil.current = 0;'), 'typing never animates chips');
const chipRow = fs.readFileSync(path.join(root, 'src/app/components/ChipRow.tsx'), 'utf8');
assert(chipRow.includes('prefers-reduced-motion'), 'reduced motion turns the animation off');
console.log('chip motion: PASS');
