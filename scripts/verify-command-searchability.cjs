// Search gate: every command must be findable by searching its own shortcut, its full name,
// and the first word of its name. Run as part of the release checks; any gap fails the build.
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
    fileName: filename,
  }).outputText;
  module._compile(output, filename);
};

global.figma = new Proxy({}, { get: () => () => undefined });
const suggestions = require(path.join(__dirname, '../src/plugin/set-properties/suggestions.ts')).default;
const { propList, flattenCommands } = require(path.join(__dirname, '../src/plugin/set-properties/prop-list.ts'));

const catalog = flattenCommands(propList, {});
// Legacy keys (for example alignBottom) run the command whose shortcut is ab; a hit on that shortcut counts.
const byShortcut = {};
for (const [key, command] of Object.entries(catalog)) byShortcut[command.shortcut || key] = command;
const keys = Object.keys(byShortcut);
const LIST_LIMIT = 12; // the search list shows at most this many name matches

// Which command does a suggestion token run? Longest command key the token starts with.
function resolve(token) {
  let best = null;
  for (const key of keys) {
    if (!token.startsWith(key)) continue;
    const rest = token.slice(key.length);
    if (rest !== '' && !byShortcut[key].hasValue && /^[A-Za-z]/.test(rest)) continue;
    if (best === null || key.length > best.length) best = key;
  }
  return best;
}

// A suggestion counts when it runs the target command, or a command with the same name (a legacy alias).
function finds(query, shortcut) {
  return suggestions({ query }).some((item) => resolve(item.data) === shortcut);
}

const firstWord = (name) =>
  (name || '').toLowerCase().replace(/^set /, '').split(/[^a-z0-9]+/).filter(Boolean)[0];
// Words that appear in many command names, or that are reserved text-discovery words, are not unique search keys.
const crowd = {};
for (const command of Object.values(byShortcut)) {
  const words = new Set((command.name || '').toLowerCase().replace(/^set /, '').split(/[^a-z0-9]+/).filter(Boolean));
  for (const word of words) (crowd[word] = crowd[word] || new Set()).add(command.shortcut);
}
const RESERVED = new Set(['text', 'content', 'find', 'first', 'all', 'append', 'prepend', 'replace']);

const failures = [];
let skippedCrowded = 0;
for (const [key, command] of Object.entries(catalog)) {
  const shortcut = command.shortcut || key;
  const name = (command.name || '').trim();
  if (key !== shortcut && !finds(key, shortcut)) failures.push(`${key}: legacy key not found`);
  if (!finds(shortcut, shortcut)) failures.push(`${shortcut}: not found by its shortcut`);
  if (!name) failures.push(`${shortcut}: has no name`);
  else if (!finds(name, shortcut)) failures.push(`${shortcut}: not found by its full name ${JSON.stringify(name)}`);
  const word = firstWord(name);
  if (word && word.length >= 3) {
    // When more commands share a first word than the list can show, the full name is the way to find it.
    if (crowd[word].size > LIST_LIMIT || RESERVED.has(word)) skippedCrowded++;
    else if (!finds(word, shortcut)) failures.push(`${shortcut}: not found by first name word ${JSON.stringify(word)}`);
  }
}

if (failures.length > 0) {
  console.error(`FAIL: ${failures.length} search gaps across ${Object.keys(catalog).length} commands`);
  failures.forEach((line) => console.error('  ' + line));
  process.exit(1);
}
console.log(
  `PASS: all ${Object.keys(catalog).length} commands are found by shortcut, full name and first name word ` +
    `(${skippedCrowded} first-word checks skipped because the word is shared by more than ${LIST_LIMIT} commands or reserved)`
);
