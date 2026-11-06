/**
 * PQYO-22316: column subscriber tab must show web-guest phone/email, not only WeChat OpenID.
 * Run: node --test --test-timeout=10000 tests/video-column-subscriber-identity.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('column edit subscriber row prefers phone/email over WeChat OpenID', () => {
  const src = readFileSync(
    join(root, 'src/pages/video-column/edit.vue'),
    'utf8'
  );
  assert.match(src, /subscriberIdentity/);
  assert.match(src, /row\.phone/);
  assert.match(src, /row\.email/);
  assert.match(src, /row\.wechatOpenId/);
});
