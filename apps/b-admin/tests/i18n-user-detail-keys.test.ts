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
  'user_detail_page and video_column_page i18n keys exist in all locales',
  { timeout: 5000 },
  () => {
    const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
    const keyPaths = [
      'user_detail_page.crumb_user_list',
      'user_detail_page.crumb_user_detail',
      'user_detail_page.no_tags',
      'user_detail_page.label_user_id',
      'user_detail_page.btn_copy',
      'user_detail_page.label_phone',
      'user_detail_page.label_first_login',
      'user_detail_page.label_wechat_unionid',
      'user_detail_page.label_wechat_openid',
      'user_detail_page.stat_watch_video',
      'user_detail_page.stat_watch_video_tip',
      'user_detail_page.stat_subscribed_column',
      'user_detail_page.stat_subscribed_column_tip',
      'user_detail_page.stat_collection_count',
      'user_detail_page.stat_collection_count_tip',
      'user_detail_page.tab_subscription',
      'user_detail_page.tab_collection',
      'user_detail_page.col_column_info',
      'user_detail_page.col_shelf_at',
      'user_detail_page.col_subscription_count',
      'user_detail_page.col_video_count',
      'user_detail_page.col_status',
      'user_detail_page.col_actions',
      'user_detail_page.no_intro',
      'user_detail_page.status_on',
      'user_detail_page.status_off',
      'user_detail_page.btn_view',
      'user_detail_page.col_form_name',
      'user_detail_page.col_submitted_at',
      'user_detail_page.btn_detail',
      'user_detail_page.toast_copy_ok',
      'user_detail_page.toast_copy_fail',
      'video_column_page.tips_desc_1',
      'video_column_page.tips_desc_2'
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
  }
);
