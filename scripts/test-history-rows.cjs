const assert = require('node:assert/strict');
const fs = require('node:fs');

const suggestions = fs.readFileSync('src/plugin/set-properties/suggestions.ts', 'utf8');
const app = fs.readFileSync('src/app/components/App.tsx', 'utf8');
const css = fs.readFileSync('src/app/styles/ui.css', 'utf8');

assert(suggestions.includes('name: suggestionText'), 'history rows must use the full command as their name');
assert(!suggestions.includes('name: `${suggestionText} - ${description}`'), 'history rows must not append descriptions');
assert(app.includes('const isHistoryRow = !query && item.name === item.data'), 'empty history rows must be identified separately');
assert(app.includes('<span className="history-command">{item.data}</span>'), 'history rows must render the full command text');
assert(app.includes('activeRow.scrollLeft = activeRow.scrollWidth'), 'selected history rows must reveal the end of long commands');
assert(css.includes('.palette-list li.history-row'), 'history rows need a dedicated layout');
assert(css.includes('overflow-x: auto'), 'history rows must scroll horizontally');
assert(css.includes('white-space: nowrap'), 'history rows must remain on one line');
assert(css.includes('width: max-content'), 'long history commands must remain whole');
assert(css.includes('padding-inline: 0'), 'history row viewport must not add a hard inner horizontal cut');
assert(css.includes('padding-inline: 16px'), 'scrollable history content must keep padding at both ends');
assert(app.includes('<span className="palette-description">{renderDescription(rowDescription)}</span>'), 'live suggestions must retain descriptions');

console.log('history row contract: PASS');
