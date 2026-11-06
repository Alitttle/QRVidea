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

test('album_collection keys exist in all locales', () => {
  const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
  const keyPaths = [
    'album_collection.title',
    'album_collection.refresh',
    'album_collection.add_album',
    'album_collection.col_name',
    'album_collection.col_album_id',
    'album_collection.col_video_count',
    'album_collection.col_time',
    'album_collection.col_actions',
    'album_collection.content_settings',
    'album_collection.appearance_settings',
    'album_collection.preview_page',
    'album_collection.generate_qr',
    'album_collection.delete',
    'album_collection.tips_title',
    'album_collection.tips_line1_prefix',
    'album_collection.demo_link_text',
    'album_collection.tips_line2',
    'album_collection.upgrade_plan',
    'album_collection.buy_more_albums',
    'album_collection.dialog_add_title',
    'album_collection.dialog_add_placeholder',
    'album_collection.dialog_confirm',
    'album_collection.dialog_qr_title',
    'album_collection.toast_fetch_failed',
    'album_collection.toast_name_required',
    'album_collection.toast_name_max',
    'album_collection.toast_create_ok',
    'album_collection.toast_create_failed',
    'album_collection.confirm_delete',
    'album_collection.toast_delete_ok',
    'album_collection.toast_delete_failed'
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
