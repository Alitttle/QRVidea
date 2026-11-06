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

test('user_tags_page i18n keys exist in all locales', { timeout: 5000 }, () => {
  const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
  const keyPaths = [
    'user_tags_page.title',
    'user_tags_page.search_placeholder',
    'user_tags_page.new_tag',
    'user_tags_page.col_name',
    'user_tags_page.col_viewer_count',
    'user_tags_page.col_actions',
    'user_tags_page.rename',
    'user_tags_page.delete',
    'user_tags_page.dialog_rename_title',
    'user_tags_page.placeholder_name',
    'user_tags_page.btn_cancel',
    'user_tags_page.btn_confirm',
    'user_tags_page.toast_name_required',
    'user_tags_page.toast_name_max',
    'user_tags_page.toast_rename_ok',
    'user_tags_page.confirm_delete_simple',
    'user_tags_page.confirm_delete_with_users',
    'user_tags_page.toast_delete_ok',
    'user_tags_page.toast_create_ok'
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
