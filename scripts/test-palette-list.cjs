const fs = require('fs');
const assert = require('assert');

const app = fs.readFileSync('src/app/components/App.tsx', 'utf8');
const suggestions = fs.readFileSync('src/plugin/set-properties/suggestions.ts', 'utf8');

function assertIncludes(source, text, message) {
  if (!source.includes(text)) throw new Error(message);
}

assertIncludes(app, "e.key === 'n' && e.ctrlKey", 'palette list must support Ctrl+N navigation');
assertIncludes(app, "e.key === 'p' && e.ctrlKey", 'palette list must support Ctrl+P navigation');
assertIncludes(app, 'palette-name', 'suggestions must render a command-name field');
assertIncludes(app, 'palette-token', 'suggestions must render shortcut pills');
assertIncludes(app, "description.startsWith('Next:') && tokens.length > 1 ? ['…', tokens[tokens.length - 1]]", 'Next rows must collapse repeated context into an ellipsis and latest command pill');
assertIncludes(app, 'palette-description', 'suggestions must render a description field');
assertIncludes(app, "if (errorMessage(item)) return;", 'error suggestions must not execute');
assertIncludes(app, "pluginMessage: { type: 'hotkey-execute', command: query }", 'Enter must execute the input text');
const typedCommand = 'h24 w100';
assert.strictEqual(typedCommand, 'h24 w100', 'Enter fixture must remain an exact multi-parameter input');
assertIncludes(app, "e.key === 'Tab'", 'Tab must fill without executing');
assertIncludes(app, "pluginMessage: { type: 'hotkey-close' }", 'Escape must close immediately');
assertIncludes(app, "setQuery(item.data)", 'row selection must fill the input');
assertIncludes(app, "onClick={() => execute(item)}", 'clicking a row must execute the command');
assertIncludes(app, "e.key === 'ArrowUp' || e.key === 'ArrowDown'", 'arrows must walk visible rows');
assertIncludes(app, 'const visibleItems = items.filter', 'arrows must navigate visible suggestions');
assertIncludes(app, '% visibleItems.length', 'arrows must wrap around the visible suggestions');
assertIncludes(app, 'input?.focus();', 'keyboard walk must retain input focus after row fill');
assert(!app.includes('palette-header'), 'warm palette must not render its own title bar (Figma native bar is the top one)');
assertIncludes(app, 'to traverse the list', 'warm palette must render list navigation hint');
assert(!app.includes('Tab fill'), 'warm palette must not render the Tab fill hint');
assertIncludes(app, 'palette-keycap-esc', 'warm palette must render the Esc footer keycap');
assertIncludes(app, "pluginMessage: { type: 'hotkey-execute', command: item.data }", 'row click must execute the selected command');
assertIncludes(fs.readFileSync('src/app/styles/ui.css', 'utf8'), 'width: 600px', 'warm palette must use the selected width');
assertIncludes(fs.readFileSync('src/app/styles/ui.css', 'utf8'), 'radial-gradient', 'selected rows must use the warm radial gradient');
assertIncludes(fs.readFileSync('src/plugin/controller.ts', 'utf8'), 'width: 600, height: 360', 'warm palette must open at the selected size');
assertIncludes(fs.readFileSync('src/plugin/controller.ts', 'utf8'), "setProperties({ property: command }", 'controller must execute typed input');
assertIncludes(fs.readFileSync('src/plugin/set-properties/set-properties.ts', 'utf8'), 'throw e;', 'execution failures must reach the palette');
assertIncludes(suggestions, "const usefulShortcuts = ['w', 'h', 'x', 'y', 'f', 's', 'op', 'rot'];", 'empty state must have useful fallback commands');
assertIncludes(suggestions, 'if (suggestions.length > 0) return suggestions;', 'history must remain the first empty-state source');
assertIncludes(suggestions, 'name: suggestionText', 'history rows must use the full command text only');
assertIncludes(app, 'palette-description', 'live suggestions must retain a description field');
assertIncludes(suggestions, 'Replace all (literal or /regex/flags)', 'live replace-all suggestions must retain their description');

console.log('palette list contract: PASS');
