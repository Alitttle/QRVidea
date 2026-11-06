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
  'selector dialog i18n keys exist in all locales',
  { timeout: 8000 },
  () => {
    const localeFiles = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP'];
    const keyPaths = [
      'dialog_template_selector.title',
      'dialog_template_selector.toast_select_one',
      'dialog_tag_selector.title_select',
      'dialog_tag_selector.btn_new_tag',
      'dialog_viewer_selector.title',
      'dialog_viewer_selector.unknown_user'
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
