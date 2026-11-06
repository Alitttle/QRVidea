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
  'album_collection & video_category_manage keys exist in all locales',
  { timeout: 5000 },
  () => {
    const locales = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP'];
    const keys = [
      'album_collection.title',
      'album_collection.toast_fetch_failed',
      'video_category_manage.page_title',
      'video_category_manage.pick_folder_title'
    ];
    for (const loc of locales) {
      const raw = JSON.parse(
        readFileSync(join(__dirname, `../src/intl/locales/${loc}.json`), 'utf8')
      ) as Record<string, unknown>;
      for (const k of keys) {
        assert.notEqual(getNestedValue(raw, k), k);
      }
    }
  }
);
