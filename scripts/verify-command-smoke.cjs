const assert = require('assert');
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

const notifications = [];
const createdProbes = [];
global.figma = {
  mixed: Symbol('mixed'),
  currentPage: { selection: [], selectedTextRange: null },
  loadFontAsync: async () => undefined,
  createText: () => {
    const probe = {
      fontName: null,
      fontSize: 12,
      textAutoResize: 'WIDTH_AND_HEIGHT',
      removed: false,
      _characters: '',
      get characters() { return this._characters; },
      set characters(v) { this._characters = v; },
      get height() { return this._characters ? this.fontSize * (this.fontName && this.fontName.family === 'Roboto' ? 1.3 : 1.2) : 0; },
      remove() { this.removed = true; },
    };
    createdProbes.push(probe);
    return probe;
  },
  notify: (message) => notifications.push(message),
  commitUndo: () => undefined,
  clientStorage: { getAsync: async () => [], setAsync: async () => undefined },
};

const parseParameters = require(path.join(__dirname, '../src/plugin/set-properties/parse-params.ts')).default;
const applyTextCommand = require(path.join(__dirname, '../src/plugin/set-properties/utils/text/apply-text-command.ts')).default;
const setStrokeWidth = require(path.join(__dirname, '../src/plugin/set-properties/utils/stroke/set-stroke-width.ts')).default;
const setAutolayoutBehavior = require(path.join(__dirname, '../src/plugin/set-properties/utils/autolayout/set-autolayout-behavior.ts')).default;
const { fitToParent } = require(path.join(__dirname, '../src/plugin/set-properties/utils/fit/fit.ts'));
const setProperties = require(path.join(__dirname, '../src/plugin/set-properties/set-properties.ts')).default;

function record(family, label, output) {
  console.log(`[${family}] ${label}: ${JSON.stringify(output)}`);
}

async function main() {
  const failures = [];
  const parse = (family, label, token) => {
    const output = parseParameters({ smoke: token });
    record(family, label, output);
    return output;
  };

  const each = parse('each-loop', 'parse each range', 'each1..3(h$n)');
  assert.strictEqual(each[0].eachCommand, true);
  assert.strictEqual(each[0].raw, 'each1..3(h$n)');

  const eachNode = { id: 'n1', name: 'Node', type: 'RECTANGLE', width: 10, height: 10, resize(w, h) { this.width = w; this.height = h; } };
  figma.currentPage.selection = [eachNode];
  try {
    await setProperties({ smoke: 'each1..3(h$n)' });
    record('each-loop', 'range expansion heights', { height: eachNode.height, notifications });
    assert.strictEqual(eachNode.height, 3);
  } catch (error) {
    failures.push(`each-loop execution: ${error.message}`);
    console.log(`[each-loop] FAIL-REAL-BUG: ${error.message}`);
  }
  for (const [variable, expected] of [['$i', 2], ['$name', 3], ['$id', 3]]) {
    eachNode.height = 10;
    await setProperties({ smoke: `each1..3(h${variable})` });
    record('each-loop', `${variable} range expansion`, eachNode.height);
    assert.strictEqual(eachNode.height, expected);
  }

  const textNode = {
    id: 'text1', name: 'Text', type: 'TEXT', characters: 'Hello world', fontName: { family: 'Inter', style: 'Regular' },
    getRangeAllFontNames: () => [{ family: 'Inter', style: 'Regular' }],
    getStyledTextSegments() { return [{ start: 0, end: this.characters.length, fontName: { family: 'Inter', style: 'Regular' }, fontSize: 12, fills: [] }]; },
    setRangeFontName() {}, setRangeFontSize() {}, setRangeFills() {},
    deleteCharacters(start, end) { this.characters = this.characters.slice(0, start) + this.characters.slice(end); },
    insertCharacters(index, value) { this.characters = this.characters.slice(0, index) + value + this.characters.slice(index); },
  };
  for (const [token, expected] of [
    ['pre:+t:"Say "', 'Say Hello world'],
    ['+t:"!"', 'Say Hello world!'],
    ['t:"world"=>"there"', 'Say Hello there!'],
  ]) {
    if (token.startsWith('pre:')) textNode.characters = 'Hello world';
    await applyTextCommand(token, [textNode]);
    record('text-edit', token, textNode.characters);
    assert.strictEqual(textNode.characters, expected);
  }
  parse('text-edit', 'parse text commands', 'pre:+t:"x" +t:"y" t:"x"=>"z"');

  for (const token of ['upper', 'lower', 'title', 'sentence']) {
    await assert.rejects(() => applyTextCommand(token, [{ ...textNode, characters: 'Hello WORLD.' }]), /Invalid Command/, `removed alias ${token} must refuse`);
  }
  record('text-style', 'removed aliases refuse', 'upper/lower/title/sentence -> Invalid Command; rewrites on ucr/lcr/tcr/senr (see test-text-format.cjs)');
  for (const token of ['ucr', 'tcr', 'senr']) parse('text-style', `parse ${token}`, token);
  for (const token of ['fw700', 'lh24', 'lhp', 'lc', 'lcr', 'ts16']) parse('text-style', `parse ${token}`, token);
  parse('text-style', 'parse ts14', 'ts14');
  assert.throws(() => parseParameters({ smoke: 'fs14' }), /Invalid Value|Invalid Command/);
  console.log('[text-style] fw/lh/ts application: UNTESTED-BY-DESIGN (font loading and Figma text properties)');

  for (const token of ['sw2', 'swl3', 'sai', 'fa#ff0000', 'sa#00ff00']) parse('paint', `parse ${token}`, token);
  const strokeNode = { type: 'RECTANGLE', strokes: [], strokeTopWeight: 0, strokeRightWeight: 0, strokeBottomWeight: 0, strokeLeftWeight: 0 };
  setStrokeWidth({ param: 'swx', value: '3px', nodes: [strokeNode] });
  record('paint', 'swx3px computation', { left: strokeNode.strokeLeftWeight, right: strokeNode.strokeRightWeight });
  assert.deepStrictEqual([strokeNode.strokeLeftWeight, strokeNode.strokeRightWeight], [3, 3]);
  console.log('[paint] fill/stroke paint mutation: UNTESTED-BY-DESIGN (Figma Paint API semantics)');

  const autoNode = { type: 'FRAME', layoutMode: 'HORIZONTAL', layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED' };
  for (const [command, value, expected] of [['fill', 'w', ['FILL', 'FIXED']], ['hug', 'h', ['FILL', 'HUG']]]) {
    setAutolayoutBehavior({ command, value, nodes: [autoNode] });
    record('axis', `${command}${value}`, { horizontal: autoNode.layoutSizingHorizontal, vertical: autoNode.layoutSizingVertical });
    assert.deepStrictEqual([autoNode.layoutSizingHorizontal, autoNode.layoutSizingVertical], expected);
  }
  parse('axis', 'parse fit/fill/hug', 'fitw fillh hug');
  console.log('[axis] fit geometry mutation: UNTESTED-BY-DESIGN (parent/node geometry and Figma layout APIs)');

  const smokeFont = { family: 'Inter', style: 'Regular' };
  const mkText = (overrides) => Object.assign({
    id: 'lt1', name: 'Label', type: 'TEXT', characters: 'hello',
    fontSize: 10, fontName: smokeFont, lineHeight: { unit: 'AUTO' },
    getRangeAllFontNames: () => [smokeFont],
  }, overrides);

  const autoPercent = mkText();
  figma.currentPage.selection = [autoPercent];
  await setProperties({ smoke: 'lhp' });
  record('lineheight', 'AUTO lhp pins measured percent', autoPercent.lineHeight);
  assert.deepStrictEqual(autoPercent.lineHeight, { value: 120, unit: 'PERCENT' });

  const autoPixels = mkText();
  figma.currentPage.selection = [autoPixels];
  await setProperties({ smoke: 'lhpx' });
  record('lineheight', 'AUTO lhpx pins measured pixels', autoPixels.lineHeight);
  assert.deepStrictEqual(autoPixels.lineHeight, { value: 12, unit: 'PIXELS' });
  assert.strictEqual(createdProbes.length, 2);
  assert.ok(createdProbes.every((probe) => probe.removed), 'every measurement probe removed');
  record('lineheight', 'probe cleanup verified', { created: createdProbes.length, removed: createdProbes.filter((probe) => probe.removed).length });

  const autoExplicit = mkText();
  figma.currentPage.selection = [autoExplicit];
  await setProperties({ smoke: 'lh150' });
  record('lineheight', 'AUTO lh150 explicit percent', autoExplicit.lineHeight);
  assert.deepStrictEqual(autoExplicit.lineHeight, { value: 150, unit: 'PERCENT' });

  const autoExplicitPx = mkText();
  figma.currentPage.selection = [autoExplicitPx];
  await setProperties({ smoke: 'lh24px' });
  record('lineheight', 'AUTO lh24px explicit pixels', autoExplicitPx.lineHeight);
  assert.deepStrictEqual(autoExplicitPx.lineHeight, { value: 24, unit: 'PIXELS' });

  const explicitConvert = mkText({ lineHeight: { value: 50, unit: 'PIXELS' } });
  figma.currentPage.selection = [explicitConvert];
  await setProperties({ smoke: 'lhp' });
  record('lineheight', 'PIXELS to PERCENT conversion', explicitConvert.lineHeight);
  assert.deepStrictEqual(explicitConvert.lineHeight, { value: 500, unit: 'PERCENT' });

  // Mixed text: lhp/lhpx convert range by range. Each styled segment is pinned
  // at its own measured AUTO value or converted with its own font size.
  const robotoBold = { family: 'Roboto', style: 'Bold' };
  const mkMixedText = (segments, overrides) => {
    const rangeCalls = [];
    const node = {
      id: 'mx1', name: 'MixedLabel', type: 'TEXT',
      characters: segments.map((segment) => segment.characters).join(''),
      fontSize: figma.mixed, fontName: figma.mixed, lineHeight: figma.mixed,
      getRangeAllFontNames: () => [...new Map(segments.map((segment) => [`${segment.fontName.family}:::${segment.fontName.style}`, segment.fontName])).values()],
      getStyledTextSegments: () => segments.map((segment) => ({ ...segment })),
      setRangeLineHeight: (start, end, value) => rangeCalls.push({ start, end, value }),
      rangeCalls,
    };
    return Object.assign(node, overrides);
  };

  const notesBeforeMixedLh = notifications.length;
  const mixedLh = mkMixedText([
    { characters: 'ab', start: 0, end: 2, fontName: smokeFont, fontSize: 10, lineHeight: { unit: 'AUTO' } },
    { characters: 'cde', start: 2, end: 5, fontName: smokeFont, fontSize: 20, lineHeight: { value: 24, unit: 'PIXELS' } },
  ]);
  figma.currentPage.selection = [mixedLh];
  await setProperties({ smoke: 'lhp' });
  record('lineheight', 'mixed line height converts per range', mixedLh.rangeCalls);
  assert.deepStrictEqual(mixedLh.rangeCalls, [
    { start: 0, end: 2, value: { value: 120, unit: 'PERCENT' } },
    { start: 2, end: 5, value: { value: 120, unit: 'PERCENT' } },
  ]);
  assert.deepStrictEqual(notifications.slice(notesBeforeMixedLh), ['Properties set successfully.'], 'no error notifications for mixed line height');
  assert.ok(mixedLh.lineHeight === figma.mixed, 'whole-node line height untouched: set per range');

  const notesBeforeMixedFont = notifications.length;
  const mixedFont = mkMixedText([
    { characters: 'ab', start: 0, end: 2, fontName: smokeFont, fontSize: 10, lineHeight: { unit: 'AUTO' } },
    { characters: 'cd', start: 2, end: 4, fontName: robotoBold, fontSize: 10, lineHeight: { unit: 'AUTO' } },
  ], { lineHeight: { unit: 'AUTO' } });
  figma.currentPage.selection = [mixedFont];
  await setProperties({ smoke: 'lhp' });
  record('lineheight', 'mixed fonts AUTO pin each range at its own measured percent', mixedFont.rangeCalls);
  assert.deepStrictEqual(mixedFont.rangeCalls, [
    { start: 0, end: 2, value: { value: 120, unit: 'PERCENT' } },
    { start: 2, end: 4, value: { value: 130, unit: 'PERCENT' } },
  ]);
  assert.deepStrictEqual(notifications.slice(notesBeforeMixedFont), ['Properties set successfully.'], 'no error notifications for mixed fonts');
  assert.deepStrictEqual(mixedFont.lineHeight, { unit: 'AUTO' }, 'whole-node line height untouched: set per range');

  const notesBeforeMixedSize = notifications.length;
  const mixedSize = mkMixedText([
    { characters: 'ab', start: 0, end: 2, fontName: smokeFont, fontSize: 10, lineHeight: { unit: 'AUTO' } },
    { characters: 'cd', start: 2, end: 4, fontName: smokeFont, fontSize: 20, lineHeight: { unit: 'AUTO' } },
  ], { fontName: smokeFont, lineHeight: { unit: 'AUTO' } });
  figma.currentPage.selection = [mixedSize];
  await setProperties({ smoke: 'lhpx' });
  record('lineheight', 'mixed font sizes AUTO pin each range at its own measured pixels', mixedSize.rangeCalls);
  assert.deepStrictEqual(mixedSize.rangeCalls, [
    { start: 0, end: 2, value: { value: 12, unit: 'PIXELS' } },
    { start: 2, end: 4, value: { value: 24, unit: 'PIXELS' } },
  ]);
  assert.deepStrictEqual(notifications.slice(notesBeforeMixedSize), ['Properties set successfully.'], 'no error notifications for mixed font sizes');
  assert.ok(createdProbes.every((probe) => probe.removed), 'every measurement probe removed, including per-range probes');

  // lha: reset line height to AUTO. No measurement, unifies mixed values.
  parse('text-style', 'parse lha', 'lha');
  const probesBeforeLha = createdProbes.length;

  const autoResetUniform = mkText({ lineHeight: { value: 24, unit: 'PIXELS' } });
  figma.currentPage.selection = [autoResetUniform];
  await setProperties({ smoke: 'lha' });
  record('lineheight', 'lha resets explicit pixels to AUTO', autoResetUniform.lineHeight);
  assert.deepStrictEqual(autoResetUniform.lineHeight, { unit: 'AUTO' });

  const autoResetMixed = mkMixedText([
    { characters: 'ab', start: 0, end: 2, fontName: smokeFont, fontSize: 10, lineHeight: { value: 130, unit: 'PERCENT' } },
    { characters: 'cd', start: 2, end: 4, fontName: robotoBold, fontSize: 10, lineHeight: { value: 24, unit: 'PIXELS' } },
  ]);
  figma.currentPage.selection = [autoResetMixed];
  await setProperties({ smoke: 'lha' });
  record('lineheight', 'lha unifies mixed line heights to AUTO', { lineHeight: autoResetMixed.lineHeight, rangeCalls: autoResetMixed.rangeCalls });
  assert.deepStrictEqual(autoResetMixed.lineHeight, { unit: 'AUTO' });
  assert.strictEqual(autoResetMixed.rangeCalls.length, 0, 'lha uses one whole-node assignment, no range writes');
  assert.strictEqual(createdProbes.length, probesBeforeLha, 'lha creates no measurement probes');

  if (failures.length > 0) {
    console.log(`FAIL: command/parse smoke suite (${failures.length} real failure(s))`);
    failures.forEach((failure) => console.log(`REAL BUG: ${failure}`));
    process.exitCode = 1;
    return;
  }
  console.log('PASS: command/parse smoke suite');
}

main().catch((error) => {
  console.error(`FAIL: ${error.stack || error}`);
  process.exitCode = 1;
});
