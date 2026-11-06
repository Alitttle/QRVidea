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
  'account_info / account_password i18n keys exist in all locales',
  { timeout: 8000 },
  () => {
    const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'];
    const keyPaths = [
      'account_info.page_title',
      'account_info.field_org_name',
      'account_info.toast_contact_required',
      'account_info.scale.s1_50',
      'account_info.ind.grp_it',
      'account_info.ind.it_sw_hw_info',
      // change-password.vue (account_password)
      'account_password.title_change',
      'account_password.title_set',
      'account_password.label_old',
      'account_password.label_new',
      'account_password.label_confirm',
      'account_password.placeholder_old',
      'account_password.placeholder_new',
      'account_password.placeholder_confirm',
      'account_password.btn_save',
      'account_password.err_pattern',
      'account_password.err_mismatch',
      'account_password.toast_change_ok',
      'account_password.toast_set_ok'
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
