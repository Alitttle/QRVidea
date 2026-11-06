/**
 * Run: timeout 30 node --test --test-timeout=10000 tests/env-redirect.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

test('env-redirect uses full-page replace and internal login href helper', () => {
  const source = readFileSync(
    join(__dirname, '../src/hooks/env-redirect.ts'),
    'utf8'
  );
  assert.doesNotMatch(source, /my\.cuplayer\.com/);
  assert.match(source, /resolveRedirectToLoginHref/);
  assert.match(source, /location\.replace/);
});

test('auth-fail-request calls redirectToLogin on code 401 and 11', () => {
  const source = readFileSync(
    join(__dirname, '../src/request/plugin/auth-fail-request.ts'),
    'utf8'
  );
  assert.match(source, /redirectToLogin\(\)/);
  assert.match(source, /errorCode === 401 \|\| errorCode === 11/);
});
