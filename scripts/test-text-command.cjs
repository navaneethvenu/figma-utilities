const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'hotkey-text-'));
execFileSync(path.join(root, 'node_modules/.bin/tsc'), ['--target', 'es2022', '--module', 'commonjs', '--strict', '--skipLibCheck', '--types', '@figma/plugin-typings', '--outDir', out, path.join(root, 'src/plugin/set-properties/utils/text/apply-text-command.ts'), path.join(root, 'src/plugin/utils/error.ts'), path.join(root, 'src/plugin/utils/errorType.ts')], { stdio: 'inherit' });
const mixed = Symbol('mixed');
global.figma = { mixed, currentPage: { selectedTextRange: null }, loadFontAsync: async (font) => { if (font.style === 'Missing') throw new Error('font failure'); } };
const apply = require(path.join(out, 'set-properties/utils/text/apply-text-command.js')).default;
function text(characters, styles = [], options = {}) { const node = { type: 'TEXT', name: 'mock', characters, fontName: { family: 'Inter', style: 'Regular' }, styles: styles.length ? styles : Array.from(characters, () => ({ family: 'Inter', style: 'Regular' })), getRangeAllFontNames: (start, end) => [...new Map(node.styles.slice(start, end).map((font) => [`${font.family}:${font.style}`, font])).values()], getRangeFontName: (start) => node.styles[start], getStyledTextSegments: () => { const segments = []; for (let start = 0; start < node.styles.length;) { let end = start + 1; while (end < node.styles.length && node.styles[end].style === node.styles[start].style) end++; segments.push({ start, end, fontName: node.styles[start] }); start = end; } return segments; }, setRangeFontName: (start, end, font) => { for (let index = start; index < end; index++) node.styles[index] = font; }, deleteCharacters: (start, end) => { if (options.failMutation) throw new Error('mutation failure'); node.characters = node.characters.slice(0, start) + node.characters.slice(end); node.styles.splice(start, end - start); }, insertCharacters: (start, value) => { if (options.failMutation || (options.failInsertOnce && !options.insertFailed)) { options.insertFailed = true; throw new Error('mutation failure'); } node.characters = node.characters.slice(0, start) + value + node.characters.slice(start); const style = node.styles[Math.max(0, Math.min(start, node.styles.length - 1))] || node.fontName; node.styles.splice(start, 0, ...Array.from(value, () => style)); } }; return node; }
async function run() {
  let n = text('Hello'); await apply('append:"!"', [n]); assert.equal(n.characters, 'Hello!');
  n = text('Hello'); await apply('prepend:">"', [n]); assert.equal(n.characters, '>Hello');
  n = text('one two one'); await apply('replace:"one"=>"X"', [n]); assert.equal(n.characters, 'X two one'); await apply('replaceall:"one"=>"Y"', [n]); assert.equal(n.characters, 'X two Y');
  n = text('a1 b22'); await apply('replace:"/([a-z])(\\\\d+)/"=>"<$1:$2>"', [n]); assert.equal(n.characters, '<a:1> b22'); await apply('replaceall:"/\\\\d+/"=>"N"', [n]); assert.equal(n.characters, '<a:N> bN');
  n = text('cat dog'); await apply('replaceall:"/\\\\w+(?= dog)/"=>"X"', [n]); assert.equal(n.characters, 'X dog');
  const firstRegex = text('a1'), secondRegex = text('b2'); await apply('replace:"/([a-z])(\\\\d)/"=>"$1-$10"', [firstRegex, secondRegex]); assert.equal(firstRegex.characters, 'a-a0'); assert.equal(secondRegex.characters, 'b-b0');
  n = text('😀😀'); await apply('replaceall:"/(?=😀)/u"=>"X"', [n]); assert.equal(n.characters, 'X😀X😀');
  n = text('😀😀'); const astralExpected = '😀😀'.replace(/(?=😀)/g, 'X'); await apply('replaceall:"/(?=😀)/"=>"X"', [n]); assert.equal(n.characters, astralExpected);
  n = text('ab'); const replacement = '$<name>|$1|$0|$01|$10|$$|$&'; const expected = 'ab'.replace(/(a)(?<name>b)/, replacement); await apply(`replace:"/(a)(?<name>b)/"=>${JSON.stringify(replacement)}`, [n]); assert.equal(n.characters, expected);
  n = text('ab'); const optional = '$<name>|$2|$10'; const optionalExpected = 'ab'.replace(/(?<name>a)(b)?/, optional); await apply(`replace:"/(?<name>a)(b)?/"=>${JSON.stringify(optional)}`, [n]); assert.equal(n.characters, optionalExpected);
  n = text('ab'); const context = '$`<$&>$\''; const contextExpected = 'ab'.replace(/b/, context); await apply(`replace:"/b/"=>${JSON.stringify(context)}`, [n]); assert.equal(n.characters, contextExpected);
  n = text('ab'); const zeroTokens = '$00|$01|$02|$09'; const zeroExpected = 'ab'.replace(/(a)(b)/, zeroTokens); await apply(`replace:"/(a)(b)/"=>${JSON.stringify(zeroTokens)}`, [n]); assert.equal(n.characters, zeroExpected);
  n = text('a'); const oneToken = '$02'; const oneExpected = 'a'.replace(/(a)/, oneToken); await apply(`replace:"/(a)/"=>${JSON.stringify(oneToken)}`, [n]); assert.equal(n.characters, oneExpected);
  n = text('"\\'); await apply('replaceall:"\\\\"=>"/"', [n]); assert.equal(n.characters, '"/');
  n = text('Hello world', Array.from('Hello ', () => ({ family: 'Inter', style: 'Regular' })).concat(Array.from('world', () => ({ family: 'Inter', style: 'Bold' })))); await apply('append:"!"', [n]); assert.equal(n.getRangeFontName(6).style, 'Bold'); assert.equal(n.characters, 'Hello world!');
  const selected = text('abcdef'); figma.currentPage.selectedTextRange = { node: selected, start: 1, end: 3 }; await apply('replace:"bc"=>"XY"', [text('ignored')]); assert.equal(selected.characters, 'aXYdef'); figma.currentPage.selectedTextRange = null;
  n = text(''); await apply('prepend:""', [n]); assert.equal(n.characters, '');
  const bad = text('bad', [{ family: 'Inter', style: 'Missing' }]); const good = text('good'); await apply('append:"!"', [bad, good]); assert.equal(bad.characters, 'bad'); assert.equal(good.characters, 'good!');
  const mutationBad = text('bad', [], { failMutation: true }); const mutationGood = text('good'); await apply('append:"!"', [mutationBad, mutationGood]); assert.equal(mutationBad.characters, 'bad'); assert.equal(mutationGood.characters, 'good!'); await assert.rejects(() => apply('append:"!"', [text('only-bad', [], { failMutation: true })]), /failed for all selected/);
  const rollback = text('styled', Array.from('styled', (_, index) => ({ family: 'Inter', style: index < 3 ? 'Regular' : 'Bold' })), { failInsertOnce: true }); const beforeStyles = rollback.styles.map((style) => style.style); await assert.rejects(() => apply('replace:"styled"=>"changed"', [rollback]), /failed for all selected/); assert.equal(rollback.characters, 'styled'); assert.deepEqual(rollback.styles.map((style) => style.style), beforeStyles);
  console.log('Focused text command tests passed: boundaries, first/all replacement, escaping, styles, range precedence, empty payload, failure continuation.');
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
