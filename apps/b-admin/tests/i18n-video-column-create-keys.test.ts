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
  'video_column_create i18n keys exist in all locales',
  { timeout: 8000 },
  () => {
    const localeFiles = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP'];
    const keyPaths = [
      'video_column_create.route_new',
      'video_column_create.section_info',
      'video_column_create.btn_save',
      'video_column_create.tags_selected',
      'video_column_edit.route_title'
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
