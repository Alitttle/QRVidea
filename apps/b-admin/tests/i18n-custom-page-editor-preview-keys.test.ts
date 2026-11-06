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
  'custom_page_editor preview/share popup i18n keys exist in all locales',
  { timeout: 12000 },
  () => {
    const localeFiles = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP', 'zh_TW'];
    const keyPaths = [
      'custom_page_editor.btn_preview_share',
      'custom_page_editor.preview_share_title',
      'custom_page_editor.draft_preview_label',
      'custom_page_editor.draft_preview_hint',
      'custom_page_editor.draft_preview_empty',
      'custom_page_editor.open_in_new_window',
      'custom_page_editor.copy_link',
      'custom_page_editor.published_page_label',
      'custom_page_editor.published_page_hint',
      'custom_page_editor.saving_wait',
      'custom_page_editor.bottom_nav_delete_confirm_title',
      'custom_page_editor.bottom_nav_delete_confirm_message',
      'custom_page_editor.bottom_nav_delete_confirm_ok',
      'custom_page_editor.bottom_nav_delete_confirm_cancel',
      'custom_page_editor.route_action_set_link',
      'custom_page_editor.route_toast_delete_ok'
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
