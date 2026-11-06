/**
 * Run: node --test --test-timeout=10000 tests/cname-unsupported-app.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const appVueFile = path.join(rootDir, '..', 'app.vue');

test('app.vue does not call unsupported cname base-path API', () => {
  const appVue = fs.readFileSync(appVueFile, 'utf8');

  assert.doesNotMatch(appVue, /get-base-path/);
  assert.doesNotMatch(appVue, /redirectCname/);
  assert.doesNotMatch(appVue, /setBasePath/);
});
