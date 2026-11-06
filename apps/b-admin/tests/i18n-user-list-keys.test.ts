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

/** Keys referenced from user-list.vue (page + dialogs/import/add-user child keys). */
const USER_LIST_KEY_PATHS = [
  'user_list.title',
  'user_list.label_nickname',
  'user_list.search_placeholder',
  'user_list.label_tags',
  'user_list.tag_placeholder',
  'user_list.reset',
  'user_list.add_user',
  'user_list.batch_import',
  'user_list.col_user_info',
  'user_list.col_first_login',
  'user_list.col_phone',
  'user_list.col_activated',
  'user_list.col_access',
  'user_list.col_actions',
  'user_list.activated_yes',
  'user_list.activated_no',
  'user_list.access_blocked',
  'user_list.access_not_blocked',
  'user_list.action_tag',
  'user_list.action_view',
  'user_list.action_remove',
  'user_list.popconfirm_remove',
  'user_list.btn_remove',
  'user_list.btn_cancel',
  'user_list.selected_count',
  'user_list.restrict_access',
  'user_list.menu_restrict',
  'user_list.menu_unrestrict',
  'user_list.remark_batch_add',
  'user_list.remark_manual_add',
  'user_list.toast_batch_tags_add_remove',
  'user_list.toast_batch_tags_add',
  'user_list.toast_batch_tags_remove',
  'user_list.toast_remove_ok',
  'user_list.toast_remove_fail',
  'user_list.confirm_block',
  'user_list.toast_block_ok',
  'user_list.toast_block_fail',
  'user_list.confirm_unblock',
  'user_list.toast_unblock_ok',
  'user_list.toast_unblock_fail',
  'user_list.import_dialog_title',
  'user_list.import_upload_file',
  'user_list.import_download_failed_data',
  'user_list.import_retry',
  'user_list.import_footer_tips',
  'user_list.import_instructions_title',
  'user_list.import_instruction_download_then_fill',
  'user_list.import_download_template',
  'user_list.import_instruction_click_upload',
  'user_list.import_toast_success_count',
  'user_list.import_toast_failed',
  'user_list.import_toast_missing_download_id',
  'user_list.import_failed_filename',
  'user_list.import_toast_download_success',
  'user_list.import_toast_download_failed',
  'user_list.add_user_dialog_title',
  'user_list.add_user_label_phone',
  'user_list.add_user_placeholder_phone',
  'user_list.add_user_btn_cancel',
  'user_list.add_user_btn_confirm',
  'user_list.add_user_rule_phone_required',
  'user_list.add_user_rule_phone_digits',
  'user_list.add_user_rule_phone_invalid',
  'user_list.add_user_toast_success'
];

test('user_list i18n keys exist in all locales', { timeout: 5000 }, () => {
  const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
  for (const locale of localeFiles) {
    const path = join(__dirname, `../src/intl/locales/${locale}.json`);
    const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
      string,
      unknown
    >;
    for (const keyPath of USER_LIST_KEY_PATHS) {
      const value = getNestedValue(json, keyPath);
      assert.notEqual(
        value,
        keyPath,
        `missing or non-string: ${locale} -> ${keyPath}`
      );
    }
  }
});
