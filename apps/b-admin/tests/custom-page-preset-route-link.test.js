import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const sourcePath = path.resolve(
  process.cwd(),
  'src/pages/custom-page/plugins/preset-route-link.ts'
);

const source = fs.readFileSync(sourcePath, 'utf8');

test('preset route constants are defined with expected keys', () => {
  assert.match(source, /PRESET_ROUTE_CLASS = 'nav-list'/);
  assert.match(source, /PRESET_ROUTE_LINK_ATTR = 'data-route-url'/);
});

test('runtime script includes click delegation for route presets', () => {
  assert.match(source, /document\.addEventListener\('click'/);
  assert.match(source, /closest\('\.\$\{PRESET_ROUTE_CLASS\}'\)/);
  assert.match(source, /window\.location\.href = url/);
});
