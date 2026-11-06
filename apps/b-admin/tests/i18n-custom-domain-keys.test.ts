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

test('custom_domain i18n keys exist in all locales', { timeout: 8000 }, () => {
  const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
  const keyPaths = [
    'nav_sidebar.custom_domain',
    'custom_domain.page_title',
    'custom_domain.page_subtitle',
    'custom_domain.step_domain_info',
    'custom_domain.step_cname',
    'custom_domain.step_done',
    'custom_domain.loading',
    'custom_domain.field_domain',
    'custom_domain.placeholder_domain',
    'custom_domain.hint_domain_icp',
    'custom_domain.field_cert',
    'custom_domain.cert_platform',
    'custom_domain.cert_custom',
    'custom_domain.cert_platform_hint',
    'custom_domain.cert_custom_hint',
    'custom_domain.btn_next',
    'custom_domain.btn_prev',
    'custom_domain.btn_verify',
    'custom_domain.btn_upload_cert',
    'custom_domain.btn_upload_key',
    'custom_domain.btn_submit',
    'custom_domain.label_domain',
    'custom_domain.label_status',
    'custom_domain.cname_guide_title',
    'custom_domain.cname_table_host',
    'custom_domain.cname_table_type',
    'custom_domain.cname_table_value',
    'custom_domain.cname_verify_hint',
    'custom_domain.cname_status_active',
    'custom_domain.cname_status_moved',
    'custom_domain.cname_status_invalid',
    'custom_domain.cname_status_unknown',
    'custom_domain.btn_copy',
    'custom_domain.success_title',
    'custom_domain.btn_sync',
    'custom_domain.btn_retry',
    'custom_domain.btn_delete',
    'custom_domain.delete_dialog_title',
    'custom_domain.delete_confirm_message',
    'custom_domain.btn_cancel',
    'custom_domain.btn_delete_confirm',
    'custom_domain.status.pending_cname',
    'custom_domain.status.enabled',
    'custom_domain.status.failed',
    'custom_domain.toast_enter_domain',
    'custom_domain.toast_submit_ok',
    'custom_domain.toast_update_ok',
    'custom_domain.toast_delete_ok',
    'custom_domain.toast_copy_ok',
    'custom_domain.eo_error.not_configured',
    'custom_domain.eo_error.duplicate_name',
    'custom_domain.eo_error.domain_no_icp',
    'custom_domain.eo_error.generic'
  ];

  for (const locale of localeFiles) {
    const filePath = join(__dirname, '../src/intl/locales', `${locale}.json`);
    const content = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;

    for (const keyPath of keyPaths) {
      const value = getNestedValue(content, keyPath);
      assert.notEqual(
        value,
        keyPath,
        `${locale}.json missing or invalid key: ${keyPath}`
      );
      assert.ok(value.length > 0, `${locale}.json empty value: ${keyPath}`);
    }
  }
});
