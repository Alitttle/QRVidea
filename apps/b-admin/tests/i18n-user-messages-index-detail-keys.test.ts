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

/** Keys referenced by src/pages/user-messages/index.vue and detail.vue */
const KEY_PATHS = [
  'user_messages_list.page_title',
  'user_messages_list.search_placeholder',
  'user_messages_list.new_form',
  'user_messages_list.col_form_name',
  'user_messages_list.col_reference_count',
  'user_messages_list.col_submit_users',
  'user_messages_list.col_created_at',
  'user_messages_list.col_actions',
  'user_messages_list.action_detail',
  'user_messages_list.action_edit',
  'user_messages_list.action_delete',
  'user_messages_list.selected_count',
  'user_messages_list.dialog_delete_title',
  'user_messages_list.btn_cancel',
  'user_messages_list.confirm_delete_one',
  'user_messages_list.confirm_delete_multi',
  'user_messages_list.toast_select_delete',
  'user_messages_list.toast_delete_ok',
  'user_messages_list.toast_delete_none',
  'user_messages_list.toast_delete_fail',
  'user_messages_detail_page.header_fields',
  'user_messages_detail_page.section_stats',
  'user_messages_detail_page.stat_yesterday',
  'user_messages_detail_page.stat_yesterday_tip',
  'user_messages_detail_page.stat_total',
  'user_messages_detail_page.stat_total_tip',
  'user_messages_detail_page.stat_ref',
  'user_messages_detail_page.stat_ref_tip',
  'user_messages_detail_page.section_form_detail',
  'user_messages_detail_page.tab_users',
  'user_messages_detail_page.tab_columns',
  'user_messages_detail_page.btn_export',
  'user_messages_detail_page.col_user_info',
  'user_messages_detail_page.wx_openid',
  'user_messages_detail_page.col_form_name',
  'user_messages_detail_page.col_submitted_at',
  'user_messages_detail_page.col_actions',
  'user_messages_detail_page.btn_detail',
  'user_messages_detail_page.col_column_name',
  'user_messages_detail_page.col_collected_count',
  'user_messages_detail_page.col_status',
  'user_messages_detail_page.status_active',
  'user_messages_detail_page.status_off',
  'user_messages_detail_page.btn_download',
  'user_messages_detail_page.btn_column_detail',
  'user_messages_detail_page.toast_load_fail',
  'user_messages_detail_page.toast_download_ok',
  'user_messages_detail_page.toast_download_fail'
];

test(
  'user-messages index & detail i18n keys exist in all locales',
  { timeout: 5000 },
  () => {
    const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
    for (const locale of localeFiles) {
      const path = join(__dirname, `../src/intl/locales/${locale}.json`);
      const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
        string,
        unknown
      >;
      for (const keyPath of KEY_PATHS) {
        const value = getNestedValue(json, keyPath);
        assert.notEqual(
          value,
          keyPath,
          `${locale}.json missing or non-string: ${keyPath}`
        );
      }
    }
  }
);
