/**
 * Run: timeout 30s node --test --test-timeout=10000 tests/user-list-phone.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { isValidViewerPhone } from '../src/tools/userList.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

test('isValidViewerPhone accepts CN 11-digit and Mexico 10-digit numbers', () => {
  assert.equal(isValidViewerPhone('13800138000'), true);
  assert.equal(isValidViewerPhone('5512345678'), true);
  assert.equal(isValidViewerPhone('+52 55 1234 5678'), true);
  assert.equal(isValidViewerPhone('123456'), false);
});

test('add-user popup no longer hard-codes 11 digits', () => {
  const vue = readFileSync(
    join(__dirname, '../src/pages/user/components/add-user-popup.vue'),
    'utf8'
  );
  assert.match(vue, /maxlength="16"/);
  assert.doesNotMatch(vue, /\\d\{11\}/);
});

test('Spanish add-user copy does not require 11 digits', () => {
  const es = JSON.parse(
    readFileSync(join(__dirname, '../src/intl/locales/es_ES.json'), 'utf8')
  );
  assert.equal(es.user_list.add_user_placeholder_phone.includes('11'), false);
  assert.equal(es.user_list.add_user_rule_phone_digits.includes('11'), false);
  assert.equal(es.user_list.add_user_rule_phone_invalid.includes('11'), false);
});
