import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadLocale(name: string): Record<string, unknown> {
  return JSON.parse(
    readFileSync(join(__dirname, `../src/intl/locales/${name}.json`), 'utf8')
  ) as Record<string, unknown>;
}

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
  'es_ES material / account / password copy is Spanish, not English fallback',
  { timeout: 8000 },
  () => {
    const es = loadLocale('es_ES');
    const en = loadLocale('en_US');
    const mustDiffer = [
      'material_page.search_placeholder',
      'material_page.col_material_info',
      'material_page.col_creator',
      'material_page.upload_with_type',
      'material_page.delete',
      'material_page.download',
      'material_page.move',
      'account_info.page_title',
      'account_info.field_org_name',
      'account_info.field_contact_name',
      'account_info.field_contact_phone',
      'account_info.field_industry',
      'account_info.btn_save',
      'account_info.toast_save_ok',
      'account_password.title_change',
      'account_password.title_set',
      'account_password.label_old',
      'account_password.label_new',
      'account_password.placeholder_old',
      'account_password.err_mismatch'
    ];
    for (const key of mustDiffer) {
      const esVal = getNestedValue(es, key);
      const enVal = getNestedValue(en, key);
      assert.notEqual(esVal, key, `missing ${key} in es_ES`);
      assert.notEqual(
        esVal,
        enVal,
        `es_ES ${key} should not reuse English: ${enVal}`
      );
    }
  }
);
