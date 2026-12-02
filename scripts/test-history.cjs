const assert = require('assert');
const { moveHistory } = require('/private/tmp/hotkey-history-test/history-navigation.js');

const history = ['h24 10', 'w100', 'inv'];
let state = { index: null, draft: '' };

let result = moveHistory(state, history, 'up', 'h24 ');
assert.deepStrictEqual(result, { state: { index: 0, draft: 'h24 ' }, query: 'h24 10' });
state = result.state;
result = moveHistory(state, history, 'up', result.query);
assert.strictEqual(result.query, 'w100');
state = result.state;
result = moveHistory(state, history, 'down', result.query);
assert.strictEqual(result.query, 'h24 10');
state = result.state;
result = moveHistory(state, history, 'down', result.query);
assert.deepStrictEqual(result, { state: { index: null, draft: 'h24 ' }, query: 'h24 ' });

assert.strictEqual(moveHistory({ index: null, draft: '' }, [], 'up', 'draft').query, 'draft');
assert.strictEqual(moveHistory({ index: 2, draft: 'draft' }, history, 'up', 'inv').query, 'inv');

const edited = moveHistory({ index: 0, draft: 'draft' }, history, 'down', 'edited');
assert.deepStrictEqual(edited, { state: { index: null, draft: 'edited' }, query: 'edited' });
const restored = moveHistory(edited.state, history, 'up', edited.query);
assert.deepStrictEqual(restored, { state: { index: 0, draft: 'edited' }, query: 'h24 10' });
console.log('history navigation tests passed');
