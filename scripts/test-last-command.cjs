const assert = require('assert');
const fs = require('fs');
const { placeholderText, commandForEnter, lastCommandFromHistory, EMPTY_HINT } = require('/private/tmp/hotkey-last-command-test/last-command.js');

assert.strictEqual(lastCommandFromHistory(['w100', 'h24']), 'w100');
assert.strictEqual(lastCommandFromHistory([]), '');
assert.strictEqual(lastCommandFromHistory(undefined), '');
assert.strictEqual(lastCommandFromHistory([42]), '');
assert.strictEqual(placeholderText('w100 h24'), 'Enter to run: w100 h24');
assert.strictEqual(placeholderText(''), EMPTY_HINT);
assert.strictEqual(placeholderText('   '), EMPTY_HINT);
assert.strictEqual(commandForEnter('', 'w100'), 'w100');
assert.strictEqual(commandForEnter('   ', 'w100'), 'w100');
assert.strictEqual(commandForEnter('h50', 'w100'), 'h50');
assert.strictEqual(commandForEnter('', ''), null);
assert.strictEqual(commandForEnter('  ', '  '), null);

const app = fs.readFileSync('src/app/components/App.tsx', 'utf8');
assert(app.includes('placeholder={placeholderText(lastCommand)}'));
assert(app.includes("payload.type === 'hotkey-history'"));
assert(app.includes('commandForEnter(query, lastCommand)'));
assert(app.includes("const [query, setQuery] = React.useState('');"), 'box must open empty');
const controller = fs.readFileSync('src/plugin/controller.ts', 'utf8');
assert(controller.includes("figma.ui.postMessage({ type: 'hotkey-history'"), 'controller still sends history');
assert(fs.readFileSync('src/app/styles/ui.css', 'utf8').includes('.palette-input::placeholder'));
console.log('last command tests passed');
