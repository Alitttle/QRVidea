import assert from 'node:assert/strict';
import test from 'node:test';

const TOKEN_KEY = 'x-auth-token';

function canFetchCustomDomainCurrent(
  storage: Record<string, string | undefined>
): boolean {
  return Boolean(storage[TOKEN_KEY]);
}

test('blocks custom-domain/current when auth token is missing', () => {
  assert.equal(canFetchCustomDomainCurrent({}), false);
});

test('allows custom-domain/current when auth token exists', () => {
  assert.equal(canFetchCustomDomainCurrent({ [TOKEN_KEY]: 'token-abc' }), true);
});
