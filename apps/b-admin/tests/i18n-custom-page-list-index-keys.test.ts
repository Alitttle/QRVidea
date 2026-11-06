import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Keys referenced by `src/pages/custom-page/index.vue` (template + script). */
const CUSTOM_PAGE_LIST_KEYS = [
  'custom_page_list.title',
  'custom_page_list.search_placeholder',
  'custom_page_list.create_page',
  'custom_page_list.tips_title',
  'custom_page_list.tips_1',
  'custom_page_list.tips_2',
  'custom_page_list.tips_3',
  'custom_page_list.col_page_info',
  'custom_page_list.col_status',
  'custom_page_list.status_published',
  'custom_page_list.status_unpublished',
  'custom_page_list.col_created_at',
  'custom_page_list.col_updated_at',
  'custom_page_list.col_actions',
  'custom_page_list.edit',
  'custom_page_list.tooltip_unpublished_no_qr',
  'custom_page_list.generate_qr',
  'custom_page_list.copy_link',
  'custom_page_list.unpublish',
  'custom_page_list.delete',
  'custom_page_list.dialog_qr_title',
  'custom_page_list.toast_fetch_failed',
  'custom_page_list.confirm_delete',
  'custom_page_list.toast_delete_ok',
  'custom_page_list.toast_delete_failed',
  'custom_page_list.toast_unpublished_no_qr',
  'custom_page_list.toast_missing_url_no_qr',
  'custom_page_list.toast_unpublished_no_link',
  'custom_page_list.toast_missing_url_no_link',
  'custom_page_list.confirm_unpublish',
  'custom_page_list.toast_unpublish_ok',
  'custom_page_list.toast_unpublish_failed'
] as const;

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

test(
  'custom-page list index i18n keys exist in all locales',
  { timeout: 5000 },
  () => {
    const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'] as const;
    for (const locale of localeFiles) {
      const path = join(__dirname, `../src/intl/locales/${locale}.json`);
      const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
        string,
        unknown
      >;
      for (const keyPath of CUSTOM_PAGE_LIST_KEYS) {
        const value = getNestedValue(json, keyPath);
        assert.notEqual(
          value,
          keyPath,
          `missing or non-string: ${keyPath} in ${locale}.json`
        );
      }
    }
  }
);
