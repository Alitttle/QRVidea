import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
  it('matches the confirmed 20-character account password maximum', () => {
    assert.equal(SUB_ACCOUNT_PASSWORD_MAX_LENGTH, 20);
  });
});

it('uses the shared account password policy and preserves optional edit passwords', () => {
  const page = readFileSync(new URL('../src/pages/account/sub-accounts.vue', import.meta.url), 'utf8');
  assert.match(page, /isValidNewPassword\(value\)/);
  assert.doesNotMatch(page, /formRules\.password\(/);
  assert.match(page, /if \(editingId\.value && !form\.password\)/);
  const languages = ['es_ES', 'en_US', 'zh_CN', 'zh_TW', 'ja_JP', 'ko_KR'];
  for (const language of languages) {
    const messages = JSON.parse(readFileSync(new URL(`../src/intl/locales/${language}.json`, import.meta.url), 'utf8'));
    assert.match(messages.sub_accounts.field_password_placeholder, /8[–-]20/, language);
  }
});

it('covers all sub-account labels in Spanish without an English fallback', () => {
  const read = (language: string) => JSON.parse(readFileSync(new URL(`../src/intl/locales/${language}.json`, import.meta.url), 'utf8'));
  const english = read('en_US').sub_accounts;
  const spanish = read('es_ES').sub_accounts;
  assert.ok(spanish);
  for (const key of Object.keys(english)) {
    assert.equal(typeof spanish[key], 'string', key);
    assert.ok(spanish[key].length, key);
    assert.deepEqual([...spanish[key].matchAll(/\{\w+\}/g)].map(match => match[0]).sort(), [...english[key].matchAll(/\{\w+\}/g)].map(match => match[0]).sort(), key);
  }
  assert.equal(spanish.title, 'Subcuentas');
});
