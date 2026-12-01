const fs = require('fs');

const app = fs.readFileSync('src/app/components/App.tsx', 'utf8');
const suggestions = fs.readFileSync('src/plugin/set-properties/suggestions.ts', 'utf8');

function assertIncludes(source, text, message) {
  if (!source.includes(text)) throw new Error(message);
}

assertIncludes(app, "e.key === 'n' && e.ctrlKey", 'palette list must support Ctrl+N navigation');
assertIncludes(app, "e.key === 'p' && e.ctrlKey", 'palette list must support Ctrl+P navigation');
assertIncludes(app, 'palette-shortcut', 'suggestions must render a shortcut field');
assertIncludes(app, 'palette-command', 'suggestions must render a command-name field');
assertIncludes(app, "if (errorMessage(item)) return;", 'error suggestions must not execute');
assertIncludes(suggestions, "const usefulShortcuts = ['w', 'h', 'x', 'y', 'f', 's', 'op', 'rot'];", 'empty state must have useful fallback commands');
assertIncludes(suggestions, 'if (suggestions.length > 0) return suggestions;', 'history must remain the first empty-state source');

console.log('palette list contract: PASS');
