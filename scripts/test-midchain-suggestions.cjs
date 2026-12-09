const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'hotkey-midchain-'));
execFileSync(path.join(root, 'node_modules/.bin/tsc'), [
  '--target', 'es2022', '--module', 'commonjs', '--strict', '--skipLibCheck',
  '--outDir', out, path.join(root, 'src/app/cursor-scope.ts'),
], { stdio: 'inherit' });
const { cursorScope, composeSuggestion, cursorWordIndex } = require(path.join(out, 'cursor-scope.js'));

const q = 'wh20 y100 f#1A73E8';
// The reported bug: cursor right after y100 asked for the last word (f#1A73E8) suggestions.
assert.deepEqual(cursorScope(q, 9), { prefix: 'wh20 y100', tail: ' f#1A73E8' }, 'cursor after y100 asks for the y100 chain');
assert.deepEqual(cursorScope(q, 7), { prefix: 'wh20 y100', tail: ' f#1A73E8' }, 'cursor inside y100 scopes to the whole word');
assert.deepEqual(cursorScope(q, 4), { prefix: 'wh20', tail: ' y100 f#1A73E8' }, 'cursor after wh20 asks for wh20');
assert.deepEqual(cursorScope(q, q.length), { prefix: q, tail: '' }, 'cursor at the end keeps full-query suggestions');
assert.deepEqual(cursorScope('', 0), { prefix: '', tail: '' }, 'empty box stays empty so history shows');
assert.deepEqual(cursorScope('wh20 ', 5), { prefix: 'wh20 ', tail: '' }, 'trailing space at the end is unchanged');
assert.deepEqual(cursorScope('wh20  y100', 5), { prefix: 'wh20', tail: '  y100' }, 'cursor between spaces scopes to the word before it');
assert.deepEqual(cursorScope('wh20 y100 r5', 5), { prefix: 'wh20 y100', tail: ' r5' }, 'cursor at the start of a word scopes to that word');
assert.deepEqual(composeSuggestion(q, 9, 'wh20 y100 r10'), { query: 'wh20 y100 r10 f#1A73E8', cursor: 13 }, 'picking replaces the cursor chain, keeps the tail, cursor stays after the replaced word');
assert.deepEqual(composeSuggestion('fit', 3, 'fit selns'), { query: 'fit selns', cursor: 9 }, 'end-of-query pick is unchanged');

// Chips must show the same word the suggestions and description are for.
assert.equal(cursorWordIndex(q, 4), 0, 'cursor after wh20 selects the wh20 chip');
assert.equal(cursorWordIndex(q, 5), 1, 'cursor at the start of y100 selects the y100 chip, as its description does');
assert.equal(cursorWordIndex(q, 7), 1, 'cursor inside y100 selects the y100 chip');
assert.equal(cursorWordIndex(q, 9), 1, 'cursor after y100 selects the y100 chip');
assert.equal(cursorWordIndex(q, 10), 2, 'cursor at the start of the last word selects that chip');
assert.equal(cursorWordIndex('wh20  y100', 5), 0, 'cursor between spaces selects the word before it');
assert.equal(cursorWordIndex('', 0), 0);
assert.equal(cursorWordIndex('tr: -h12', 8), 0, 'origin piece typed apart from its command is one word');
assert.equal(cursorWordIndex('w100 tr: -h12', 13), 1, 'origin plus command counts once after another word');

const app = fs.readFileSync(path.join(root, 'src/app/components/App.tsx'), 'utf8');
assert(app.includes('cursorScope(value, position).prefix'), 'queries must be scoped to the cursor word');
assert(app.includes('composeSuggestion('), 'picking a suggestion must keep the tail');
assert(app.includes('hiddenSides(query, cursorPosition)') && !app.includes('cursorTokenIndex'), 'chips must follow the same cursor word as the suggestions');
assert(!app.includes('const rowDescription = isMidChain'), 'rows must show their own description');
console.log('mid-chain suggestions: PASS');
