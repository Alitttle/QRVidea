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

test(
  'video_column_page i18n keys for index.vue exist in all locales',
  { timeout: 8000 },
  () => {
    const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
    const keyPaths = [
      'video_column_page.title',
      'video_column_page.search_placeholder',
      'video_column_page.create',
      'video_column_page.empty_tips_title',
      'video_column_page.tips_desc_1',
      'video_column_page.tips_desc_2',
      'video_column_page.empty_tips_demo_link',
      'video_column_page.empty_tips_price_more_link',
      'video_column_page.col_info',
      'video_column_page.col_status',
      'video_column_page.status_on_shelf',
      'video_column_page.status_not_on_shelf',
      'video_column_page.col_subscribe',
      'video_column_page.col_update_episodes',
      'video_column_page.col_viewer_view',
      'video_column_page.col_last_shelf_at',
      'video_column_page.col_actions',
      'video_column_page.detail',
      'video_column_page.tooltip_no_share_qr',
      'video_column_page.generate_qr',
      'video_column_page.settings',
      'video_column_page.copy_link',
      'video_column_page.delete',
      'video_column_page.selected_count_with_unit',
      'video_column_page.action_shelf_on',
      'video_column_page.action_shelf_off',
      'video_column_page.dialog_qr_title'
    ];
    for (const locale of localeFiles) {
      const path = join(__dirname, `../src/intl/locales/${locale}.json`);
      const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
        string,
        unknown
      >;
      for (const keyPath of keyPaths) {
        const value = getNestedValue(json, keyPath);
        assert.notEqual(
          value,
          keyPath,
          `Missing i18n key "${keyPath}" in locale ${locale}`
        );
      }
    }
  }
);
