/**
 * Run: node --experimental-strip-types --test tests/login-page-href.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  resolveLoginPageHref,
  resolveRegisterPageHref,
  resolveRedirectToLoginHref
} from '../src/utils/login-page-href.ts';

test('dev + windowOrigin uses current origin for hash login', () => {
  assert.equal(
    resolveLoginPageHref({
      webDomain: 'http://127.0.0.1:8080',
      isDev: true,
      windowOrigin: 'http://127.0.0.1:8081'
    }),
    'http://127.0.0.1:8081/#/login'
  );
});

test('non-dev uses WEB_DOMAIN', () => {
  assert.equal(
    resolveLoginPageHref({
      webDomain: 'https://v.example.com',
      isDev: false,
      windowOrigin: 'http://127.0.0.1:8081'
    }),
    'https://v.example.com/#/login'
  );
});

test('dev without origin falls back to WEB_DOMAIN', () => {
  assert.equal(
    resolveLoginPageHref({
      webDomain: 'http://127.0.0.1:8080/',
      isDev: true,
      windowOrigin: undefined
    }),
    'http://127.0.0.1:8080/#/login'
  );
});

test('redirect target uses dev-login in dev mode', () => {
  assert.equal(
    resolveRedirectToLoginHref({
      isDev: true,
      webDomain: 'https://v.example.com'
    }),
    '/dev-login.html'
  );
});

test('redirect target uses WEB_DOMAIN login in non-dev mode', () => {
  assert.equal(
    resolveRedirectToLoginHref({
      isDev: false,
      webDomain: 'https://test-mexico-admin.kingswayvideo.com'
    }),
    'https://test-mexico-admin.kingswayvideo.com/#/login'
  );
});

test('dev + windowOrigin uses current origin for hash register', () => {
  assert.equal(
    resolveRegisterPageHref({
      webDomain: 'http://127.0.0.1:8080',
      isDev: true,
      windowOrigin: 'http://127.0.0.1:8081'
    }),
    'http://127.0.0.1:8081/#/register'
  );
});

test('non-dev register uses WEB_DOMAIN', () => {
  assert.equal(
    resolveRegisterPageHref({
      webDomain: 'https://test-mexico-admin.kingswayvideo.com',
      isDev: false,
      windowOrigin: 'http://127.0.0.1:8081'
    }),
    'https://test-mexico-admin.kingswayvideo.com/#/register'
  );
});
