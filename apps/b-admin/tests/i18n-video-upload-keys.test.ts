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

test('video_upload i18n keys exist in all locales', () => {
  const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'];
  const keyPaths = [
    'video_upload.page_title',
    'video_upload.label_video_directory',
    'video_upload.warning_text',
    'video_upload.tip1',
    'video_upload.section_upload_list',
    'video_upload.col_name',
    'video_upload.default_category',
    'video_upload.drag_hint',
    'video_upload.watermark_desc',
    'video_upload.watermark_pos_tr',
    'video_upload.progress_completed',
    'video_upload.progress_error',
    'video_upload.label_anti_record',
    'video_upload.anti_record_enqueue_tip',
    'video_upload.trial_limit',
    'video_upload.limit_loading'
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
