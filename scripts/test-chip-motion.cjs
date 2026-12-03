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
assert.equal(m.CHIP_MOVE_MS, 240);
assert.equal(m.CHIP_FADE_MS, 160);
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
assert.equal(m.moveDuration(0), 240);
assert.equal(m.moveDuration(100), 240);
assert.equal(m.moveDuration(200), 320);
assert.equal(m.moveDuration(5000), 480);

// Only the cursor-move case animates; typing remounts nothing and stays still.
const app = fs.readFileSync(path.join(root, 'src/app/components/App.tsx'), 'utf8');
assert(app.includes('<ChipRow tokens='), 'typing rows render chips through ChipRow');
assert(app.includes('motionUntil.current = performance.now() + 400') && app.includes('e.currentTarget.value === query'), 'chips animate only when the cursor moved and the text did not change');
assert(app.includes('motionUntil.current = 0;'), 'typing never animates chips');
const chipRow = fs.readFileSync(path.join(root, 'src/app/components/ChipRow.tsx'), 'utf8');
assert(chipRow.includes('prefers-reduced-motion'), 'reduced motion turns the animation off');

// Rapid moves: retarget, never restart or stack.
{
  const t = (list) => list.map((c) => ({ ...c, entering: false, leaving: false }));
  const a = t(m.reconcileChips([], ['…', 'a', '…']));
  const b = m.reconcileChips(a, ['…', 'b', '…']);           // a shrinks out, b grows in
  const leavingA = b.find((c) => c.id === 'a:0');
  assert(leavingA && leavingA.leaving, 'removed chip keeps shrinking');
  const c = m.reconcileChips(b, ['…', 'c', '…']);           // second fast move
  assert(c.find((x) => x.id === 'a:0') === leavingA, 'a chip that is already shrinking is the same object, so its animation is not restarted');
  assert(c.find((x) => x.id === 'b:0').leaving, 'a chip that was growing now shrinks from where it is');
  const ids = c.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length, 'no duplicate chip ids');
  const back = m.reconcileChips(c, ['…', 'a', '…']);        // word comes back while shrinking
  const ids2 = back.map((x) => x.id);
  assert.equal(new Set(ids2).size, ids2.length, 'a returning word does not duplicate its chip');
  assert(back.find((x) => x.id === 'a:0' && !x.leaving), 'returning word is a live chip again');
  let list = a;
  for (const w of ['b', 'c', 'd', 'e', 'f', 'g']) list = m.reconcileChips(list, ['…', w, '…']);
  assert(list.filter((x) => x.leaving).length <= m.CHIP_MAX_LEAVING, 'shrinking chips never pile up');
}
const rowSrc = fs.readFileSync(path.join(root, 'src/app/components/ChipRow.tsx'), 'utf8');
assert(rowSrc.includes('currentFrame(element)') && rowSrc.includes('animation.cancel()'), 'a moving chip continues from its current size and opacity');
assert(app.includes('setShownCursor(cursorRef.current)') && app.includes('movePending'), 'chips and description switch together when the suggestions arrive');
assert(app.includes('walkSelectUntil.current = performance.now() + 250') && app.includes('if (performance.now() < walkSelectUntil.current) return;'), 'walking the list with up/down must not request new suggestions');

// Fuzz: random fast moves never duplicate chips, never lose a live chip, never pile up shrinking chips.
{
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const words = ['fit', 'y100', 'f#1A73E8', 'r100', 'wh20'];
  let list = [];
  for (let n = 0; n < 500; n += 1) {
    const w = words[Math.floor(rnd() * words.length)];
    const tokens = rnd() < 0.5 ? ['…', w, '…'] : rnd() < 0.5 ? ['…', w] : [w, '…'];
    list = m.reconcileChips(list.map((c) => ({ ...c, entering: false })), tokens);
    const ids = list.map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length, 'no duplicate chip ids');
    assert.deepEqual(list.filter((c) => !c.leaving).map((c) => c.text), tokens, 'live chips are exactly the tokens');
    assert(list.filter((c) => c.leaving).length <= m.CHIP_MAX_LEAVING);
  }
}
assert(rowSrc.includes("element.style.pointerEvents = ''") && rowSrc.includes('running.current.get(chip.id) ?? []'), 'a chip that comes back drops every earlier animation, including finished ones with a fill, so it is never left invisible');
{
  // Every place that asks the plugin for suggestions: typing, and a cursor move into another word. Fills and up/down never ask.
  const calls = (app.match(/sendQuery\(/g) || []).length;
  assert.equal(calls, 3, 'sendQuery is called from onChange, onSelect and the reset after a run, nowhere else');
  const fillBody = app.slice(app.indexOf('const fill = '), app.indexOf('const execute = '));
  assert(fillBody.includes('walkSelectUntil.current') && !fillBody.includes('sendQuery('), 'tab and click fill never ask for suggestions');
  const keyBody = app.slice(app.indexOf('const onKeyDown'), app.indexOf("e.key === 'n' && e.ctrlKey"));
  assert(keyBody.includes('walkSelectUntil.current') && !keyBody.includes('sendQuery('), 'up and down never ask for suggestions');
}
assert(app.includes('const hideSummary = isTypingRow && !isNextRow && !isMidChain && splitTokens(name).length > 1;') && app.includes('{!hideSummary && <span className="palette-description">'), 'with the cursor at the very end of a command with several words there is no description');
assert(!app.includes('endOfCommand'));
console.log('chip motion: PASS');
