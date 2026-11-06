import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Keys referenced by `src/pages/secure-video/index.vue` (template; hook toasts use same `video_page` namespace). */
const SECURE_VIDEO_INDEX_KEYS = [
  'video_page.sidebar_title',
  'video_list.list_title',
  'video_page.upload',
  'video_page.new_folder',
  'video_page.manage',
  'video_page.delete_videos',
  'video_page.move_videos',
  'video_page.add_folder_title',
  'video_page.add_folder_placeholder',
  'video_page.add_folder_confirm',
  'video_page.move_folder_title'
] as const;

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
  'secure-video index i18n keys exist in all locales',
  { timeout: 8000 },
  () => {
    const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'] as const;
    for (const locale of localeFiles) {
      const path = join(__dirname, `../src/intl/locales/${locale}.json`);
      const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
        string,
        unknown
      >;
      for (const keyPath of SECURE_VIDEO_INDEX_KEYS) {
        const value = getNestedValue(json, keyPath);
        assert.notEqual(
          value,
          keyPath,
          `missing or non-string: ${keyPath} in ${locale}.json`
        );
      }
    }
  }
);
