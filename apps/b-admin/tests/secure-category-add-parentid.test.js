/**
 * Category create must default parentid to virtual root (1).
 * Run: timeout 60s node --test --test-timeout=10000 tests/secure-category-add-parentid.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const manageSrc = readFileSync(
  join(__dirname, '../src/pages/secure-category/use-category-manage.ts'),
  'utf8'
);
const pageSrc = readFileSync(
  join(__dirname, '../src/pages/secure-category/index.vue'),
  'utf8'
);

test('ensureAddOrModifyCategory defaults parentid to 1', () => {
  assert.match(
    manageSrc,
    /Number\(addOrModifyCategoryState\.value\.cataid\) \|\| 1/
  );
});

test('create button falls back to parent id 1 when nothing selected', () => {
  assert.match(
    pageSrc,
    /handleAddOrModifyCategory\(state\.selectedCategory \|\| '1'\)/
  );
});
