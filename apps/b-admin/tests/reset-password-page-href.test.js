/**
 * Run: timeout 30 node --experimental-strip-types --test tests/reset-password-page-href.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveResetPasswordPageHref } from '../src/utils/reset-password-page-href.ts';

test('resolveResetPasswordPageHref builds hash reset URL', () => {
  const href = resolveResetPasswordPageHref({
    webDomain: 'https://admin.example.com/',
    email: 'user@example.com',
    lip: 'abc123',
    ts: 1234567890
  });
  assert.equal(
    href,
    'https://admin.example.com/#/reset-password?user=user%40example.com&lip=abc123&ts=1234567890'
  );
});
