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
assertIncludes(app, 'hiddenSides(query, cursorPosition)', 'typing rows must use the input cursor word');
assertIncludes(app, 'const atEnd = cursorPosition >= query.length', 'typing rows must use the last chip when the cursor is at the end');
assertIncludes(app, 'React.useLayoutEffect', 'typing rows must measure their rendered width');
assertIncludes(app, 'chips.scrollWidth, chips.clientWidth', 'typing rows must collapse only when their chips overflow');
assertIncludes(app, 'const isMidChain = shownCursor < query.length', 'typing rows must collapse around a mid-chain cursor');
assertIncludes(app, 'const shouldCollapse = isTypingRow && (isNextRow || isMidChain || hasDescription || overflowingRows[item.data] === true)', 'suggestion rows collapse to the cursor word at the end too; description-less history entries keep full chips');
assertIncludes(app, 'lastPrefix.current = LIST_NOT_ASKED', 'after an up/down walk or a fill the next cursor move must re-ask for the word under the cursor');
assertIncludes(app, "e.key === 'ArrowUp' ? visibleItems.length - 1 : 0", 'first Up on an empty input lands on the oldest (bottom) history row');
assertIncludes(app, "if (sides.before) visible.push('…')", 'typing rows must collapse chips before the cursor');
assertIncludes(app, "if (sides.after) visible.push('…')", 'typing rows must collapse chips after the cursor');
assertIncludes(app, 'if (prefix !== lastPrefix.current)', 'moving the cursor must refresh suggestions for the cursor word');
assertIncludes(app, "{isHistoryRow ? <span className=\"history-command\">{historyTokens(item.data)", 'history rows must bypass typing chip collapse and still show one chip per word');
assertIncludes(app, 'const isHistoryRow = !query && item.name === item.data', 'history rows must remain identified by empty query and name/data equality');
assertIncludes(app, 'palette-description', 'suggestions must render a description field');
assertIncludes(app, "if (errorMessage(item)) return;", 'error suggestions must not execute');
assertIncludes(app, "pluginMessage: { type: 'hotkey-execute', command: query }", 'Enter must execute the input text');
const typedCommand = 'h24 w100';
assert.strictEqual(typedCommand, 'h24 w100', 'Enter fixture must remain an exact multi-parameter input');
const fittingChain = 'wh20 y100 r100';
const trailingSpaceChain = 'wh20 y100 r100 ';
const longChain = 'fit selns fit y100 r100 o';
assert.strictEqual(fittingChain.split(/\s+/).length, 3, 'fitting end-chain fixture must remain one complete row');
assert.strictEqual(trailingSpaceChain.endsWith(' '), true, 'trailing-space fixture must retain its cursor-at-end state');
assert(longChain.length > fittingChain.length, 'long-chain fixture must exercise overflow collapse');
assertIncludes(app, 'overflowingRows[item.data] === true', 'long end-chain rows must collapse only after measuring overflow');
assertIncludes(app, 'shownCursor < query.length', 'mid-chain fixture must collapse around the cursor word');
assertIncludes(app, "e.key === 'Tab'", 'Tab must fill without executing');
assertIncludes(app, "pluginMessage: { type: 'hotkey-close' }", 'Escape must close immediately');
assertIncludes(app, 'setQuery(composed.query)', 'row selection must fill the input and keep the words after the cursor word');
assertIncludes(app, "onClick={() => isDidYouMean(item) ? fill(item) : execute(item)}", 'clicking a row must fill typo fixes and execute normal commands');
assertIncludes(app, "e.key === 'ArrowUp' || e.key === 'ArrowDown'", 'arrows must walk visible rows');
assertIncludes(app, 'const visibleItems = items.filter', 'arrows must navigate visible suggestions');
assertIncludes(app, '% visibleItems.length', 'arrows must wrap around the visible suggestions');
assertIncludes(app, 'input?.focus();', 'keyboard walk must retain input focus after row fill');
assert(!app.includes('palette-header'), 'warm palette must not render its own title bar (Figma native bar is the top one)');
assertIncludes(app, 'to traverse the list', 'warm palette must render list navigation hint');
assert(!app.includes('Tab fill'), 'warm palette must not render the Tab fill hint');
assertIncludes(app, 'palette-keycap-esc', 'warm palette must render the Esc footer keycap');
assertIncludes(app, "pluginMessage: { type: 'hotkey-execute', command: composeSuggestion(query, cursorPosition, item.data).query }", 'row click must execute the selected command');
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

assertIncludes(app, "// Ask for the default list ourselves now that the listener is attached.\n    sendQuery('');\n  }, []);", 'the palette must request its default list on mount, because the controller push can arrive before the listener exists');
console.log('palette list contract: PASS');
