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

test('zh_TW locale exists and has essential keys', () => {
  const path = join(__dirname, '../src/intl/locales/zh_TW.json');
  const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
    string,
    unknown
  >;
  const keyPaths = [
    'nav_sidebar.overview',
    'common_nav.language',
    'common_nav.lang_zh_TW',
    'video_upload.page_title'
  ];

  for (const keyPath of keyPaths) {
    const value = getNestedValue(json, keyPath);
    assert.notEqual(value, keyPath);
  }
});
