/**
 * Spanish lead-capture review page must not stay English stubs or hardcoded 表单名称.
 * Run: timeout 20s node --test --test-timeout=10000 tests/user-messages-review-es-locale.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const es = JSON.parse(
  readFileSync(join(root, 'src/intl/locales/es_ES.json'), 'utf8')
);
const en = JSON.parse(
  readFileSync(join(root, 'src/intl/locales/en_US.json'), 'utf8')
);
const zh = JSON.parse(
  readFileSync(join(root, 'src/intl/locales/zh_CN.json'), 'utf8')
);
const layoutSrc = readFileSync(
  join(root, 'src/components/user-messages/collection-detail-layout.vue'),
  'utf8'
);

const KEYS = [
  'search_placeholder',
  'btn_refresh',
  'btn_approve',
  'btn_reject',
  'btn_prev',
  'btn_next',
  'empty_none',
  'empty_done',
  'reject_title',
  'reject_placeholder',
  'btn_cancel',
  'btn_confirm_reject',
  'form_name_label',
  'section_collected',
  'empty_collected',
  'status_pending',
  'status_approved',
  'status_rejected'
];

test('user_messages_review Spanish strings are distinct from zh/en stubs', () => {
  assert.equal(es.user_messages.route_review, 'Revisión de captación');
  assert.notEqual(es.user_messages.route_review, en.user_messages.route_review);
  for (const key of KEYS) {
    const value = es.user_messages_review[key];
    assert.equal(typeof value, 'string', key);
    assert.ok(value.length > 0, key);
    assert.notEqual(value, en.user_messages_review[key], key);
    assert.notEqual(value, zh.user_messages_review[key], key);
    assert.doesNotMatch(value, /[\u4e00-\u9fff]/, key);
  }
});

test('collection detail layout uses i18n instead of hardcoded Chinese', () => {
  assert.match(layoutSrc, /user_messages_review\.form_name_label/);
  assert.match(layoutSrc, /user_messages_review\.section_collected/);
  assert.match(layoutSrc, /user_messages_review\.empty_collected/);
  assert.match(layoutSrc, /user_messages_review\.status_pending/);
  assert.doesNotMatch(layoutSrc, /表单名称/);
  assert.doesNotMatch(layoutSrc, /采集信息/);
  assert.doesNotMatch(layoutSrc, /暂无采集信息/);
});
