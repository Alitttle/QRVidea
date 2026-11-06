/**
 * Run: node --experimental-strip-types --test --test-timeout=10000 tests/auth-public-request.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { isPublicAuthPath } from '../src/request/public-auth-paths.ts';

test('isPublicAuthPath matches register email endpoint', () => {
  assert.equal(
    isPublicAuthPath('https://api.example.com/auth/register/email'),
    true
  );
  assert.equal(isPublicAuthPath('/auth/register/email'), true);
});

test('isPublicAuthPath matches login and no longer the removed captcha endpoint', () => {
  assert.equal(isPublicAuthPath('/auth/login'), true);
  assert.equal(isPublicAuthPath('/auth/kaptcha?t=1'), false);
});

test('isPublicAuthPath does not match protected user endpoint', () => {
  assert.equal(isPublicAuthPath('/user/get-user'), false);
  assert.equal(
    isPublicAuthPath('https://api.example.com/user/get-user'),
    false
  );
});
