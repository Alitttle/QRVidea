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

test('user_video_category dialog keys exist in all locales', () => {
  const localeFiles = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP'];
  const keyPaths = [
    'user_video_category.create_dialog_title',
    'user_video_category.edit_dialog_title',
    'user_video_category.field_name',
    'user_video_category.placeholder_name',
    'user_video_category.cover_tip_create',
    'user_video_category.add_video',
    'user_video_category.pick_link_title',
    'user_video_category.search_video_placeholder',
    'user_video_category.empty_columns',
    'user_video_category.unit_field_submit',
    'user_video_category.btn_clear',
    'user_video_category.toast_add_partial',
    'user_video_category.add_pdf',
    'user_video_category.tag_audio',
    'user_video_category.search_pdf_placeholder',
    'user_video_category.empty_audio_materials',
    'user_video_category.pick_link_hint_material_with_form'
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
