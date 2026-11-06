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
  'video_outline i18n keys used by video-outline-edit.vue exist in all locales',
  { timeout: 8000 },
  () => {
    const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
    const keyPaths = [
      'video_outline.breadcrumb_parent',
      'video_outline.breadcrumb_current',
      'video_outline.field_intro_label',
      'video_outline.placeholder_intro',
      'video_outline.section_chapters',
      'video_outline.btn_add_chapter',
      'video_outline.chapter_title',
      'video_outline.btn_delete',
      'video_outline.field_chapter_title',
      'video_outline.placeholder_chapter_title',
      'video_outline.field_start',
      'video_outline.field_end',
      'video_outline.placeholder_time',
      'video_outline.field_points',
      'video_outline.placeholder_point',
      'video_outline.btn_add_point',
      'video_outline.field_keywords',
      'video_outline.placeholder_keywords',
      'video_outline.btn_cancel',
      'video_outline.btn_save',
      'video_outline.toast_save_ok',
      'video_outline.toast_save_fail',
      'video_outline.toast_load_fail'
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
