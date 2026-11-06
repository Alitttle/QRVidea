/**
 * Run: timeout 20 node --test --test-timeout=10000 tests/login-password-toggle.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('login password eye toggles input type', () => {
  const source = readFileSync(join(root, 'src/pages/login.vue'), 'utf8');
  assert.match(source, /showLoginPassword/);
  assert.match(source, /:type="showLoginPassword \? 'text' : 'password'"/);
  assert.match(source, /toggleLoginPassword/);
  assert.match(source, /el-input__password-toggle/);
  assert.doesNotMatch(source, /el-input__clear/);
});

test('column edit password eye uses native button click', () => {
  const source = readFileSync(
    join(root, 'src/pages/video-column/edit.vue'),
    'utf8'
  );
  assert.match(source, /class="password-visibility-btn"/);
  assert.match(
    source,
    /class="password-visibility-btn"[\s\S]{0,180}@click="showPassword = !showPassword"/
  );
  assert.match(source, /:icon="showPassword \? 'view' : 'hide'"/);
});
