/**
 * Login page header should not show "back to official website" link.
 * Run: timeout 30 node --test tests/login-page-header.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

test(
  'login page header omits back-to-official link',
  { timeout: 10000 },
  () => {
    const loginVue = readFileSync(
      join(__dirname, '../src/pages/login.vue'),
      'utf8'
    );
    assert.doesNotMatch(loginVue, /login_page\.back_official/);
    assert.doesNotMatch(
      loginVue,
      /<a[^>]*href="https:\/\/www\.cuplayer\.com\/"[^>]*>\s*\{\{\s*t\('login_page\.back_official'\)/
    );
  }
);
