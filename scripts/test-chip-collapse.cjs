const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'hotkey-chip-collapse-'));
execFileSync(path.join(root, 'node_modules/.bin/tsc'), [
  '--target', 'es2022', '--module', 'commonjs', '--strict', '--skipLibCheck',
  '--outDir', out, path.join(root, 'src/app/chip-collapse.ts'),
], { stdio: 'inherit' });

const { contentExceedsWidth } = require(path.join(out, 'chip-collapse.js'));
assert.equal(contentExceedsWidth(219, 220), false, 'fitting chips must remain expanded');
assert.equal(contentExceedsWidth(221, 220), true, 'chips clipped by the palette-name width must collapse');
assert.equal(contentExceedsWidth(600, 220), true, 'long chains must collapse before a chip is clipped');

const app = fs.readFileSync(path.join(root, 'src/app/components/App.tsx'), 'utf8');
assert(app.includes("row.querySelector('.palette-name')"), 'measurement must inspect the chip container');
assert(app.includes('chips.scrollWidth, chips.clientWidth'), 'measurement must compare chip content and available width');
assert(!app.includes('hotkey-cursor-description'), 'rows carry their own descriptions, no separate cursor lookup');
console.log('chip collapse measurement: PASS');
