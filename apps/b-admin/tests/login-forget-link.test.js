/**
 * Run: timeout 30 node --test tests/login-forget-link.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

test('login page links forgot password to internal /forget route', () => {
  const loginVue = readFileSync(
    join(__dirname, '../src/pages/login.vue'),
    'utf8'
  );
  assert.match(loginVue, /<router-link to="\/forget">/);
  assert.doesNotMatch(loginVue, /my\.cuplayer\.com\/forget/);
});

test('change-password page links reset to internal /forget route', () => {
  const changePasswordVue = readFileSync(
    join(__dirname, '../src/pages/account/change-password.vue'),
    'utf8'
  );
  assert.match(changePasswordVue, /<router-link[^>]*to="\/forget">/);
  assert.doesNotMatch(changePasswordVue, /my\.cuplayer\.com\/forget/);
});

test('router registers forget and reset password routes', () => {
  const routerTs = readFileSync(
    join(__dirname, '../src/router/index.ts'),
    'utf8'
  );
  assert.match(routerTs, /path: '\/forget'/);
  assert.match(routerTs, /path: '\/reset-password'/);
  assert.match(routerTs, /forget-password\.vue/);
  assert.match(routerTs, /reset-password\.vue/);
});
