import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

function getNestedValue(obj: unknown, path: string): string {
  const keys = path.split('.');
  let result: unknown = obj;
  for (const key of keys) {
    if (result && typeof result === 'object' && key in result) {
      result = (result as Record<string, unknown>)[key];
    } else {
      return path;
    }
  }
  return typeof result === 'string' ? result : path;
}

test('user_messages_create i18n keys exist in all locales', () => {
  const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP', 'es_ES'];
  const keyPaths = [
    'user_messages_create.section_basic',
    'user_messages_create.section_config',
    'user_messages_create.field_form_name',
    'user_messages_create.placeholder_form_name',
    'user_messages_create.field_info_collection',
    'user_messages_create.btn_add_field',
    'user_messages_create.btn_save',
    'user_messages_create.btn_cancel',
    'user_messages_create.preview_submit',
    'user_messages_create.field_type_name',
    'user_messages_create.rule_message'
  ];
  for (const locale of localeFiles) {
    const path = join(__dirname, `../src/intl/locales/${locale}.json`);
    const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
      string,
      unknown
    >;
    for (const keyPath of keyPaths) {
      const value = getNestedValue(json, keyPath);
      assert.notEqual(value, keyPath);
    }
  }
});
