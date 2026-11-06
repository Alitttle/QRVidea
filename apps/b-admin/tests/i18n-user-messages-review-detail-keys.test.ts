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

test('user messages review/detail i18n keys exist in all locales', () => {
  const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
  const keyPaths = [
    'user_messages_review.search_placeholder',
    'user_messages_review.btn_refresh',
    'user_messages_review.btn_approve',
    'user_messages_review.btn_reject',
    'user_messages_review.btn_prev',
    'user_messages_review.btn_next',
    'user_messages_review.empty_none',
    'user_messages_review.empty_done',
    'user_messages_review.reject_title',
    'user_messages_review.reject_placeholder',
    'user_messages_review.btn_cancel',
    'user_messages_review.btn_confirm_reject',
    'user_messages_review.toast_load_fail',
    'user_messages_review.toast_last',
    'user_messages_review.toast_first',
    'user_messages_review.toast_approve_ok',
    'user_messages_review.toast_reject_ok',
    'user_messages_review.toast_action_fail',
    'user_messages_detail_page.section_stats',
    'user_messages_detail_page.btn_download',
    'user_messages_collection_detail.crumb_info_collection'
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
