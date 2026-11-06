/**
 * Run: timeout 20s node --test --test-timeout=10000 tests/host-setting-domain-limit.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const hostVue = readFileSync(
  join(root, 'src/pages/global-setting/host.vue'),
  'utf8'
);

test('blocked and allowed domain lists share domainNum limit', () => {
  assert.match(hostVue, /currentEnableCount\.value >= maxN/);
  assert.match(hostVue, /currentDisableCount\.value >= maxN/);
  assert.doesNotMatch(hostVue, /currentDisableCount\.value >= 5/);
});
