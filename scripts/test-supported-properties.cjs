const assert = require('assert');
const fs = require('fs');
const path = require('path');
function source(name) {
  return fs.readFileSync(path.join(__dirname, '../src/plugin/set-properties/utils/color', name), 'utf8');
}

const fill = source('fill-supported-nodes.ts');
const paint = source('supported-nodes.ts');
function declaredNodes(text, name) {
  const match = text.match(new RegExp(`const ${name}: NodeType\\[\\] = \\[([\\s\\S]*?)\\]`));
  assert(match, `${name} declaration`);
  return [...match[1].matchAll(/'([A-Z_]+)'/g)].map((item) => item[1]);
}

const unsupportedFills = declaredNodes(fill, 'unsupportedFillNodes');
const unsupportedPaint = declaredNodes(paint, 'unsupportedNodes');
assert(!unsupportedFills.includes('BOOLEAN_OPERATION'));
assert(!unsupportedFills.includes('SECTION'));
assert(unsupportedFills.includes('GROUP'));
assert(!unsupportedPaint.includes('BOOLEAN_OPERATION'));
assert(unsupportedPaint.includes('SECTION'));
assert(unsupportedPaint.includes('GROUP'));

console.log('PASS: Boolean operation and Section fills supported; Group paint remains unsupported');
