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

test('qr_code_dialog keys exist in all locales', () => {
  const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
  const keyPaths = [
    'qr_code_dialog.style_title',
    'qr_code_dialog.color_title',
    'qr_code_dialog.foreground_color',
    'qr_code_dialog.background_color',
    'qr_code_dialog.icon_title',
    'qr_code_dialog.text_title',
    'qr_code_dialog.text_placeholder',
    'qr_code_dialog.link_title',
    'qr_code_dialog.copy_link',
    'qr_code_dialog.toast_copy_success',
    'qr_code_dialog.toast_copy_failed',
    'qr_code_dialog.save',
    'qr_code_dialog.save_large',
    'qr_code_dialog.toast_save_failed',
    'image_selector.preview_alt',
    'image_selector.replace_hint'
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
});
