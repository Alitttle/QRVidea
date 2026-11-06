import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isSubAccountFieldRequired,
  SUB_ACCOUNT_PASSWORD_MAX_LENGTH
} from '../src/utils/sub-account-form.ts';

describe('isSubAccountFieldRequired', () => {
  it('create: email/password/username/role/expire are required, phone is not', () => {
    assert.equal(isSubAccountFieldRequired('email', 'create'), true);
    assert.equal(isSubAccountFieldRequired('password', 'create'), true);
    assert.equal(isSubAccountFieldRequired('username', 'create'), true);
    assert.equal(isSubAccountFieldRequired('role', 'create'), true);
    assert.equal(isSubAccountFieldRequired('expire', 'create'), true);
    assert.equal(isSubAccountFieldRequired('videoScope', 'create'), true);
    assert.equal(isSubAccountFieldRequired('cata', 'create'), true);
    assert.equal(isSubAccountFieldRequired('phone', 'create'), false);
    assert.equal(isSubAccountFieldRequired('updatePasswd', 'create'), false);
  });

  it('edit: password and email are not required', () => {
    assert.equal(isSubAccountFieldRequired('email', 'edit'), false);
    assert.equal(isSubAccountFieldRequired('password', 'edit'), false);
    assert.equal(isSubAccountFieldRequired('username', 'edit'), true);
    assert.equal(isSubAccountFieldRequired('expire', 'edit'), true);
    assert.equal(isSubAccountFieldRequired('phone', 'edit'), false);
  });
});

describe('SUB_ACCOUNT_PASSWORD_MAX_LENGTH', () => {
  it('matches PwcInput maxlength / checkPasswd upper bound', () => {
    assert.equal(SUB_ACCOUNT_PASSWORD_MAX_LENGTH, 16);
  });
});
