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
  'video column detail plv-pagination uses video_select_dialog pagination keys (all locales)',
  { timeout: 12000 },
  () => {
    const localeFiles = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP', 'zh_TW'];
    const keyPaths = [
      'video_select_dialog.pagination_total_page',
      'video_select_dialog.pagination_size_item',
      'video_select_dialog.pagination_jump',
      'video_select_dialog.pagination_page'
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
          `${locale} missing or non-string ${keyPath}`
        );
      }
    }
  }
);

test('video_column_edit_page i18n keys exist in all locales', () => {
  const localeFiles = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP', 'zh_TW'];
  const keyPaths = [
    'video_column_edit_page.no_intro',
    'video_column_edit_page.publish_channel_label',
    'video_column_edit_page.publish_channel_wechat',
    'video_column_edit_page.shelf_time_label',
    'video_column_edit_page.password_label',
    'video_column_edit_page.update_to_episode',
    'video_column_edit_page.status_updating',
    'video_column_edit_page.section_stats',
    'video_column_edit_page.stat_pv',
    'video_column_edit_page.stat_uv',
    'video_column_edit_page.stat_subscribe',
    'video_column_edit_page.stat_collected',
    'video_column_edit_page.section_content',
    'video_column_edit_page.tab_content',
    'video_column_edit_page.tab_subscribers',
    'video_column_edit_page.tab_collection',
    'video_column_edit_page.content_search_placeholder',
    'video_column_edit_page.btn_add_video',
    'video_column_edit_page.col_content_info',
    'video_column_edit_page.col_sort',
    'video_column_edit_page.col_visit_view',
    'video_column_edit_page.col_added_time',
    'video_column_edit_page.col_actions',
    'video_column_edit_page.btn_sort',
    'video_column_edit_page.btn_remove',
    'video_column_edit_page.selected_count',
    'video_column_edit_page.btn_delete',
    'video_column_edit_page.col_sub_user',
    'video_column_edit_page.wx_openid',
    'video_column_edit_page.col_sub_time',
    'video_column_edit_page.col_watch_count',
    'video_column_edit_page.btn_view',
    'video_column_edit_page.collection_search_placeholder',
    'video_column_edit_page.collection_status_placeholder',
    'video_column_edit_page.btn_go_review',
    'video_column_edit_page.col_user_info',
    'video_column_edit_page.col_submit_time',
    'video_column_edit_page.col_review_status',
    'video_column_edit_page.btn_detail',
    'video_column_edit_page.sort_dialog_title',
    'video_column_edit_page.toast_add_ok',
    'video_column_edit_page.review_pending'
  ];
  for (const locale of localeFiles) {
    const path = join(__dirname, `../src/intl/locales/${locale}.json`);
    const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
      string,
      unknown
    >;
    for (const keyPath of keyPaths) {
      const value = getNestedValue(json, keyPath);
      assert.notEqual(value, keyPath, `${locale} missing ${keyPath}`);
    }
  }
});
