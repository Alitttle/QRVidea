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

test('video_column_page i18n keys exist in all locales', () => {
  const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
  const keyPaths = [
    'video_column_page.title',
    'video_column_page.search_placeholder',
    'video_column_page.create',
    'video_column_page.col_info',
    'video_column_page.col_status',
    'video_column_page.col_subscribe',
    'video_column_page.col_update_count',
    'video_column_page.col_viewer_view',
    'video_column_page.col_last_shelf_at',
    'video_column_page.col_actions',
    'video_column_page.status_on_shelf',
    'video_column_page.status_off_shelf',
    'video_column_page.detail',
    'video_column_page.generate_qr',
    'video_column_page.settings',
    'video_column_page.copy_link',
    'video_column_page.delete',
    'video_column_page.selected_count',
    'video_column_page.batch_on_shelf',
    'video_column_page.batch_off_shelf',
    'video_column_page.batch_delete',
    'video_column_page.dialog_qr_title',
    'video_column_page.toast_no_qr',
    'video_column_page.toast_no_link',
    'video_column_page.confirm_delete',
    'video_column_page.toast_delete_ok',
    'video_column_page.toast_delete_failed',
    'video_column_page.confirm_batch_shelf',
    'video_column_page.toast_batch_shelf_ok',
    'video_column_page.toast_batch_shelf_failed',
    'video_column_page.confirm_batch_delete',
    'video_column_page.toast_batch_delete_ok',
    'video_column_page.toast_batch_delete_failed',
    'video_column_page.access_free',
    'video_column_page.access_password',
    'video_column_page.access_permission',
    'video_column_page.access_unknown'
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
