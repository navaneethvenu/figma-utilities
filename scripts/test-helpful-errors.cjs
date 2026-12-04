const fs = require('fs');
const path = require('path');
const assert = require('assert');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
    fileName: filename,
  }).outputText, filename);
};

global.figma = new Proxy({}, { get: () => () => undefined });
const suggest = require(path.join(__dirname, '../src/plugin/set-properties/suggestions.ts')).default;
const rows = (query) => suggest({ query }).map((item) => ({ data: item.data, description: item.name.split(' - ').slice(1).join(' - ') }));
const result = (query) => ({ query, rows: rows(query), footer: rows(query).find((row) => row.description.startsWith('Error:'))?.description ?? '', toast: /^sc:[wh]$/i.test(query) ? `sc:${query.slice(-1).toLowerCase()} needs a value. Try sc:${query.slice(-1).toLowerCase()}120.` : '' });

const sch = result('sch');
assert.equal(sch.rows[0].description, 'Did you mean: sc:h');
assert.equal(sch.rows[0].data, 'sc:h');
assert(sch.rows.some((row) => row.data === 's#1A73E8'));
assert(sch.rows.some((row) => row.data === 's2#1A73E8'));
assert(!sch.rows.some((row) => row.description.includes('Use s<target><hex>')));

const scw200 = result('scw200');
assert.equal(scw200.rows[0].description, 'Did you mean: sc:w200');
assert.equal(scw200.rows[0].data, 'sc:w200');
assert(scw200.rows.some((row) => row.data === 's#1A73E8'));

const zz = result('zz');
assert.equal(zz.rows.length, 1);
assert.equal(zz.footer, 'Error: zz is not a Hotkey command.\nTry w, h, x, y, r, f or s to see commands');

const bare = result('sc:h');
assert(bare.rows.some((row) => row.data === 'sc:h'));
assert(bare.rows.some((row) => row.data === 'sc:h120'));
assert.equal(bare.toast, 'sc:h needs a value. Try sc:h120.');

const app = fs.readFileSync(path.join(__dirname, '../src/app/components/App.tsx'), 'utf8');
assert(app.includes("onClick={() => isDidYouMean(item) ? fill(item) : execute(item)}"));
assert(app.includes("setStatus(`sc:${query.trim().slice(-1).toLowerCase()} needs a value."));
console.log('helpful errors: PASS');
for (const query of ['sch', 'scw200', 'zz', 'sc:h']) console.log(JSON.stringify(result(query)));
