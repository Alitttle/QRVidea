import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidNewPassword } from '../src/utils/password-policy.ts';

test('new passwords require 8–20 characters, uppercase, lowercase and a digit', () => {
  for (const password of ['Aa123456', 'Aa1' + 'x'.repeat(17)]) assert.equal(isValidNewPassword(password), true);
  for (const password of ['Aa12345', 'Aa1' + 'x'.repeat(18), 'abcdefgh1', 'ABCDEFGH1', 'Abcdefgh', null]) assert.equal(isValidNewPassword(password), false);
});
