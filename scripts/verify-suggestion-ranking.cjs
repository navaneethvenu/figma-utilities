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

const expected = {
  'b:h12': 'b:h12 - Set Height to 12px (origin: Bottom)',
  h12: 'h12 - Set Height to 12px',
  c: 'c - Stretch all Constraints',
  'c:': 'c: - Set transform origin to Center',
  text: 't:"text" - Text command',
  ts: 'ts - Set Text Size to (Enter Value)',
  fs: 'fsb - Filter Selection to Boolean Operations',
  prepend: 'prepend:"text" - Text command',
  append: 'append:"text" - Text command',
  replace: 'replace:"find"=>"replace" - Text command',
};

for (const [query, expectedTop] of Object.entries(expected)) {
  const top = suggestions({ query })
    .slice(0, 5)
    .map((item) => `${item.data} - ${item.name.split(' - ')[1]}`);
  console.log(`QUERY ${JSON.stringify(query)}`);
  top.forEach((item, index) => console.log(`${index + 1}. ${item}`));
  if (top[0] !== expectedTop) {
    throw new Error(
      `Expected ${JSON.stringify(expectedTop)} first for ${JSON.stringify(query)}, got ${JSON.stringify(top[0])}`
    );
  }
}

// Searching the word "text" must list the text commands (user-confirmed Oct 21 fix), not only the t"" template.
{
  const textResults = suggestions({ query: 'text' }).map((item) => item.data);
  const need = ['lhp', 'lha', 'lhpx', 'lc', 'uc', 'tc', 'lcr', 'ucr', 'senr'];
  const missing = need.filter((token) => !textResults.includes(token));
  if (missing.length > 0 || textResults.length < 15) {
    throw new Error(`Search "text" is missing text commands: ${missing.join(', ')} (got ${textResults.length})`);
  }
}

// Searching "swap" must list the swap commands, not only the swap group (reported Nov 30).
{
  const swapResults = suggestions({ query: 'swap' }).map((item) => item.data);
  const need = ['swapf', 'swapx', 'swapy'];
  const missing = need.filter((token) => !swapResults.includes(token));
  if (missing.length > 0) throw new Error(`Search "swap" is missing: ${missing.join(', ')}`);
}

console.log('PASS: exact-value ranking and regression cases');
