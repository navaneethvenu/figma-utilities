const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 }, fileName: f }).outputText, f);
const loaded = [];
let failFont = false;
global.figma = { mixed: Symbol('mixed'), currentPage: { selection: [], selectedTextRange: null }, loadFontAsync: async (font) => { if (failFont) throw new Error('font failure'); loaded.push(`${font.family}/${font.style}`); } };
const apply = require(path.join(__dirname, '../src/plugin/set-properties/utils/text/apply-text-command.ts')).default;
const parse = require(path.join(__dirname, '../src/plugin/set-properties/parse-params.ts')).default;
function parent(failInsert = false) { return { children: [], insertChild(i, child) { if (failInsert) throw new Error('insert failure'); const old = this.children.indexOf(child); if (old >= 0) this.children.splice(old, 1); this.children.splice(Math.min(i, this.children.length), 0, child); child.parent = this; } }; }
function text(value, fonts, failClone = false, failTrim = false, styleData = null) {
  const styles = (styleData ? styleData.slice() : Array.from(value, (_, i) => fonts[i % fonts.length])).map(style => style.fontName ? style : ({ fontName: style, fills: [{ type: 'SOLID', color: style === fonts[1] ? { r: 0, g: 1, b: 0 } : { r: 1, g: 0, b: 0 } }], fontSize: 16, hyperlink: null, paragraphIndent: 2, textStyleId: 'style-a' }));
  const node = { type: 'TEXT', name: 'split', parent: null, fontName: fonts[0], _characters: value,
    get characters() { return this._characters; }, set characters(v) { this._characters = v; },
    getRangeAllFontNames: () => fonts,
    getStyledTextSegments() { const segments = []; let start = 0; while (start < styles.length) { const style = styles[start]; let end = start + 1; while (end < styles.length && JSON.stringify(styles[end]) === JSON.stringify(style)) end++; segments.push({ start, end, ...JSON.parse(JSON.stringify(style)) }); start = end; } return segments; },
    setRangeFontName(s, e, value) { for (let i = s; i < e; i++) styles[i].fontName = value; }, setRangeFills(s, e, value) { for (let i = s; i < e; i++) styles[i].fills = value; }, setRangeFontSize(s, e, value) { for (let i = s; i < e; i++) styles[i].fontSize = value; }, setRangeHyperlink(s, e, value) { for (let i = s; i < e; i++) styles[i].hyperlink = value; }, setRangeParagraphIndent(s, e, value) { for (let i = s; i < e; i++) styles[i].paragraphIndent = value; }, setRangeTextStyleId(s, e, value) { for (let i = s; i < e; i++) styles[i].textStyleId = value; },
    deleteCharacters(start, end) { this._characters = this._characters.slice(0, start) + this._characters.slice(end); styles.splice(start, end - start); if (failTrim && !this._failedDelete) { this._failedDelete = true; throw new Error('partial delete failure'); } },
    insertCharacters(index, value) { this._characters = this._characters.slice(0, index) + value + this._characters.slice(index); styles.splice(index, 0, ...Array.from(value, () => JSON.parse(JSON.stringify(styles[Math.max(0, index - 1)] || styles[0])))); },
    clone() { if (failClone) throw new Error('clone failure'); const copy = text(this.characters, fonts, false, failTrim, styles); copy.name = 'split-clone'; copy.remove = () => { const i = copy.parent?.children.indexOf(copy) ?? -1; if (i >= 0) copy.parent.children.splice(i, 1); }; return copy; }, remove() {} };
  return node;
}
(async () => {
  const p = parent(), regular = { family: 'Inter', style: 'Regular' }, bold = { family: 'Inter', style: 'Bold' };
  const source = text('one two three', [regular, bold], false, false, [...Array(4).fill(regular), ...Array(4).fill(bold), ...Array(5).fill(regular)]); const beforeStyles = JSON.stringify(source.getStyledTextSegments()); p.insertChild(0, source); global.figma.currentPage.selection = [source];
  await apply('split', [source]); assert.deepStrictEqual(global.figma.currentPage.selection.map(n => n.characters), ['one', 'two', 'three']); assert.deepStrictEqual(p.children.map(n => n.characters), ['one', 'two', 'three']); assert(loaded.includes('Inter/Bold')); assert.strictEqual(global.figma.currentPage.selection[1].getStyledTextSegments()[0].fontName.style, 'Bold'); assert.notStrictEqual(JSON.stringify(source.getStyledTextSegments()), beforeStyles);
  const quoted = text('a|b||c', [regular]); p.insertChild(0, quoted); global.figma.currentPage.selectedTextRange = null; await apply('split:"|"', [quoted]); assert.deepStrictEqual(global.figma.currentPage.selection.map(n => n.characters), ['a', 'b', '', 'c']);
  const failing = text('keep,also', [regular], true); p.insertChild(0, failing); const beforeChildren = p.children.slice(); global.figma.currentPage.selection = [failing]; await apply('split:","', [failing]); assert.strictEqual(failing.characters, 'keep,also'); assert.deepStrictEqual(p.children, beforeChildren);
  const partial = text('keep,also', [regular], false, true); p.insertChild(0, partial); const beforePartial = partial.characters; const partialStyles = JSON.stringify(partial.getStyledTextSegments()); await apply('split:","', [partial]); assert.strictEqual(partial.characters, beforePartial); assert.strictEqual(JSON.stringify(partial.getStyledTextSegments()), partialStyles);
  const fontFailure = text('keep,also', [regular]); p.insertChild(0, fontFailure); const fontBefore = fontFailure.characters; failFont = true; await apply('split:","', [fontFailure]); failFont = false; assert.strictEqual(fontFailure.characters, fontBefore); assert.deepStrictEqual(p.children.filter(n => n === fontFailure), [fontFailure]);
  const insertParent = parent(true); const insertFailure = text('keep,also', [regular]); insertParent.insertChild = () => { throw new Error('insert failure'); }; insertFailure.parent = insertParent; insertParent.children.push(insertFailure); const insertBefore = insertFailure.characters; await apply('split:","', [insertFailure]); assert.strictEqual(insertFailure.characters, insertBefore); assert.deepStrictEqual(insertParent.children, [insertFailure]);
  global.figma.currentPage.selectedTextRange = { node: source, start: 0, end: 3 }; await assert.rejects(() => apply('split', [source]), /active text range/); global.figma.currentPage.selectedTextRange = null;
  for (const token of ['split', 'split:', 'split:","', 'split:" | "']) assert.strictEqual(parse({ split: token })[0].textCommand, true);
  console.log('PASS: executable split delimiters, empty segments, order, font loading, rich ranges, range rejection, and rollback');
  console.log('Boundary: Figma-native clone legality, auto-layout reflow, and host font failures remain unverified.');
})().catch(error => { console.error(error); process.exitCode = 1; });
