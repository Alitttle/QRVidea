/**
 * PQYO-23196：用户姓名相关 i18n 键全语言齐全。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

function getNestedValue(obj, path) {
  const keys = path.split('.');
  let result = obj;
  for (const key of keys) {
    if (result && typeof result === 'object' && key in result) {
      result = result[key];
    } else {
      return path;
    }
  }
  return typeof result === 'string' ? result : path;
}

const REAL_NAME_KEY_PATHS = [
  'user_list.col_real_name',
  'user_list.label_real_name',
  'user_list.add_user_label_real_name',
  'user_list.btn_export',
  'user_list.error_main_only_set_real_name',
  'user_list.error_main_only_export'
];

test(
  'user_list realName i18n keys exist in all locales',
  { timeout: 5000 },
  () => {
    const available = ['zh_CN', 'zh_TW', 'en_US', 'ja_JP', 'ko_KR'];
    for (const locale of available) {
      const path = join(__dirname, `../src/intl/locales/${locale}.json`);
      const json = JSON.parse(readFileSync(path, 'utf8'));
      for (const keyPath of REAL_NAME_KEY_PATHS) {
        const value = getNestedValue(json, keyPath);
        assert.notEqual(
          value,
          keyPath,
          `missing or non-string: ${locale} -> ${keyPath}`
        );
      }
    }
  }
);
