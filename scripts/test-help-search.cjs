// A plain word that is not a command name finds commands by their example help text.
const fs = require('fs'), path = require('path'), ts = require('typescript');
require.extensions['.ts'] = (m, f) => {
  m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 }, fileName: f }).outputText, f);
};
global.figma = new Proxy({}, { get: () => () => undefined });
const suggest = require(path.join(__dirname, '../src/plugin/set-properties/suggestions.ts')).default;
const names = (q) => suggest({ query: q }).map((x) => x.data);
let bad = 0;
const need = (q, tokens) => {
  const got = names(q);
  for (const t of tokens) if (!got.includes(t)) { bad++; console.log('FAIL', q, 'missing', t, 'got', got.slice(0, 8)); }
};
need('second', ['f2#1A73E8', 's2#1A73E8', 'fd2', 'fd-2', 'sd2', 'sd-2']);
need('secon', ['fd2', 'sd2']);
need('stroke', ['s#1A73E8']);
need('swap', ['swap', 'swapf']);
need('fill', ['fill', 'fillw']);
if (bad) process.exit(1);
console.log('PASS help search');
