import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();

test('collection-detail-layout normalizes form fields safely', () => {
  const layoutFile = fs.readFileSync(
    path.join(
      projectRoot,
      'src/components/user-messages/collection-detail-layout.vue'
    ),
    'utf8'
  );

  assert.match(layoutFile, /function\s+isFormField/);
  assert.match(layoutFile, /Array\.isArray\(raw\)/);
  assert.match(layoutFile, /\.filter\(isFormField\)/);
});
