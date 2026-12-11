import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clearAuthSessionExpired,
  consumeAuthSessionExpired,
  extractAuthToken,
  getAuthFailureCode,
  hasAuthSessionExpired,
  hasTrialAuthSessionExpired,
  isForbiddenManageSession,
  isAuthEntryLocation,
  isAuthFailureCode,
  markAuthSessionExpired,
  persistAuthToken,
  clearStoredAuthToken
} from '../src/utils/auth-session.ts';

function createSessionStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key)
  };
}

test('extracts login tokens from direct and nested API envelopes', () => {
  assert.equal(extractAuthToken({ token: 'direct-token' }), 'direct-token');
  assert.equal(
    extractAuthToken({
      status: 'success',
      statusCode: 200,
      data: { token: 'nested-token' }
    }),
    'nested-token'
  );
  assert.equal(extractAuthToken({ data: { token: 123 } }), '');
  assert.equal(extractAuthToken(null), '');
});

test('recognizes only expired or missing manage sessions as auth failures', () => {
  assert.equal(getAuthFailureCode({ statusCode: 401 }), 401);
  assert.equal(getAuthFailureCode({ code: 11 }), 11);
  assert.equal(
    getAuthFailureCode({
      response: {
        status: 401,
        data: { message: '登录已过期' }
      }
    }),
    401
  );
  assert.equal(isAuthFailureCode(401), true);
  assert.equal(isAuthFailureCode(11), true);
  assert.equal(isAuthFailureCode(403), false);
});

test('recognizes generic guard 403 as a missing manage session', () => {
  assert.equal(
    isForbiddenManageSession({
      statusCode: 403,
      message: 'Forbidden resource'
    }),
    true
  );
  assert.equal(
    isForbiddenManageSession({
      response: {
        status: 403,
        data: { statusCode: 403, message: 'Forbidden resource' }
      }
    }),
    true
  );
  assert.equal(
    isForbiddenManageSession({
      statusCode: 403,
      message: '无权访问该资源'
    }),
    false
  );
});

test('session-expired notice is consumed only once', () => {
  const storage = createSessionStorage();
  markAuthSessionExpired(storage);
  assert.equal(consumeAuthSessionExpired(storage), true);
  assert.equal(consumeAuthSessionExpired(storage), false);
});

test('distinguishes an expired guest credential from an expired member credential', () => {
  const storage = createSessionStorage();
  const token = `header.${Buffer.from(JSON.stringify({ isTrial: true })).toString('base64url')}.signature`;
  markAuthSessionExpired(storage, token);
  assert.equal(hasAuthSessionExpired(storage), true);
  assert.equal(hasTrialAuthSessionExpired(storage), true);
  markAuthSessionExpired(storage, 'unknown-member-credential');
  assert.equal(hasAuthSessionExpired(storage), true);
  assert.equal(hasTrialAuthSessionExpired(storage), false);
});

test('session-expired notice remains available until explicitly cleared', () => {
  const storage = {
    value: '1',
    getItem() {
      return this.value;
    },
    removeItem() {
      this.value = '';
    }
  };
  assert.equal(hasAuthSessionExpired(storage), true);
  assert.equal(hasAuthSessionExpired(storage), true);
  clearAuthSessionExpired(storage);
  assert.equal(hasAuthSessionExpired(storage), false);
});

test('detects auth entry routes without matching protected pages', () => {
  assert.equal(isAuthEntryLocation('#/?login=1'), true);
  assert.equal(isAuthEntryLocation('#/login?from=test'), true);
  assert.equal(isAuthEntryLocation('#/reset-password?token=abc'), true);
  assert.equal(isAuthEntryLocation('#/secure/overview'), false);
});

test('persists and clears a shared cookie on the configured parent domain', () => {
  const cookies = [];
  const events = [];
  globalThis.window = {
    dispatchEvent(event) { events.push(event.type); },
    location: {
      protocol: 'https:',
      hostname: 'app.example.com'
    },
    localStorage: {
      value: '',
      getItem() {
        return this.value || null;
      },
      setItem(_key, value) {
        this.value = value;
      },
      removeItem() {
        this.value = '';
      }
    },
    __VOD_PRIVATE__: {
      authCookieDomain: '.example.com',
      authCookieSameSite: 'Lax'
    }
  };
  globalThis.document = {
    cookie: '',
    set cookie(value) {
      cookies.push(value);
    }
  };
  try {
    persistAuthToken('session-token');
    assert.match(cookies.at(-1), /Domain=example\.com/);
    assert.match(cookies.at(-1), /Secure/);
    clearStoredAuthToken();
    assert.deepEqual(events, ['qrveo:auth-token-change', 'qrveo:auth-token-change']);
    assert.ok(
      cookies.some(
        (value) =>
          value.includes('Max-Age=0') &&
          !value.includes('Domain=example.com')
      )
    );
    assert.ok(
      cookies.some(
        (value) =>
          value.includes('Max-Age=0') &&
          value.includes('Domain=example.com')
      )
    );
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
});
