/**
 * Ensures plvConfirm i18n keys exist in every locale (regression for mixed-language dialogs).
 * Run: node --test tests/confirm-dialog-locale-keys.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const localesDir = join(__dirname, '../src/intl/locales');

const FILES = [
  'zh_CN.json',
  'zh_TW.json',
  'en_US.json',
  'ko_KR.json',
  'ja_JP.json'
];

function get(obj, path) {
  return path.split('.').reduce((acc, key) => acc?.[key], obj);
}

for (const file of FILES) {
  test(`locale ${file} has plvConfirm + route-hover delete dialog keys`, () => {
    const raw = readFileSync(join(localesDir, file), 'utf8');
    const data = JSON.parse(raw);
    assert.equal(get(data, 'common.btn_confirm').length > 0, true);
    assert.equal(get(data, 'common.btn_cancel').length > 0, true);
    assert.equal(get(data, 'common.dialog_title_tip').length > 0, true);
    assert.equal(
      get(data, 'custom_page_editor.route_nav_delete_confirm_title').length > 0,
      true
    );
    assert.equal(
      get(data, 'custom_page_editor.route_nav_delete_confirm_message').length >
        0,
      true
    );
    assert.equal(
      get(data, 'custom_page_editor.route_nav_delete_confirm_btn').length > 0,
      true
    );
    assert.equal(
      get(data, 'custom_page_editor.toast_nav_copy_ok').length > 0,
      true
    );
    assert.equal(
      get(data, 'custom_page_editor.toast_nav_delete_ok').length > 0,
      true
    );
    assert.equal(
      get(data, 'custom_page_editor.leave_confirm_message').length > 0,
      true
    );
    assert.equal(
      get(data, 'custom_page_editor.leave_confirm_save_and_leave').length > 0,
      true
    );
    assert.equal(
      get(data, 'custom_page_editor.leave_confirm_leave_direct').length > 0,
      true
    );
  });
}
