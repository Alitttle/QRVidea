/**
 * Material library list must not show cancelled / incomplete uploads.
 * Run: timeout 60s node --test --test-timeout=10000 tests/material-list-hide-cancelled.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

test('material list requests only success status', () => {
  const src = readFileSync(
    join(__dirname, '../src/pages/material/index.vue'),
    'utf8'
  );
  assert.match(src, /status:\s*'success'/);
});
