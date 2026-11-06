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
  'user_video_category index page i18n keys exist in all locales',
  { timeout: 8000 },
  () => {
    const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
    const keyPaths = [
      'user_video_category.page_title',
      'user_video_category.all_categories',
      'user_video_category.edit',
      'user_video_category.delete',
      'user_video_category.add_content',
      'user_video_category.total_items',
      'user_video_category.loading',
      'user_video_category.empty_items',
      'user_video_category.col_content',
      'user_video_category.col_type',
      'user_video_category.col_sort',
      'user_video_category.col_actions',
      'user_video_category.sort',
      'user_video_category.remove',
      'user_video_category.empty_select_left',
      'user_video_category.empty_select_left_hint_html',
      'user_video_category.sort_dialog_title',
      'user_video_category.sort_dialog_placeholder',
      'user_video_category.cancel',
      'user_video_category.confirm',
      'user_video_category.breadcrumb_root',
      'user_video_category.tag_video',
      'user_video_category.tag_column',
      'user_video_category.meta_unavailable',
      'user_video_category.unit_videos',
      'user_video_category.column_prefix',
      'user_video_category.toast_max_depth',
      'user_video_category.toast_input_name',
      'user_video_category.toast_create_ok',
      'user_video_category.toast_update_ok',
      'user_video_category.confirm_delete_category',
      'user_video_category.toast_delete_ok',
      'user_video_category.confirm_remove_item',
      'user_video_category.toast_removed',
      'user_video_category.toast_sort_index_failed',
      'user_video_category.toast_sort_input_invalid',
      'user_video_category.toast_sort_ok',
      'user_video_category.toast_sort_failed'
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
