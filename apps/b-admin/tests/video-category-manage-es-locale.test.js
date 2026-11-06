/**
 * Spanish catalog-management page must not stay English stubs or hardcoded 源文件播放.
 * Run: timeout 20s node --test --test-timeout=10000 tests/video-category-manage-es-locale.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const es = JSON.parse(
  readFileSync(join(root, 'src/intl/locales/es_ES.json'), 'utf8')
);
const en = JSON.parse(
  readFileSync(join(root, 'src/intl/locales/en_US.json'), 'utf8')
);
const zh = JSON.parse(
  readFileSync(join(root, 'src/intl/locales/zh_CN.json'), 'utf8')
);
const badgeSrc = readFileSync(
  join(root, 'src/pages/secure-category/source-play-button.vue'),
  'utf8'
);

const KEYS = [
  'page_title',
  'btn_create',
  'btn_modify',
  'btn_delete',
  'btn_move',
  'btn_props_full',
  'tree_add',
  'tree_delete',
  'delete_dialog_title',
  'delete_tip_main',
  'confirm',
  'source_play_badge'
];

test('video_category_manage Spanish strings are distinct from zh/en stubs', () => {
  for (const key of KEYS) {
    const value = es.video_category_manage[key];
    assert.equal(typeof value, 'string', key);
    assert.ok(value.length > 0, key);
    assert.notEqual(value, en.video_category_manage[key], key);
    assert.notEqual(value, zh.video_category_manage[key], key);
    assert.doesNotMatch(value, /[\u4e00-\u9fff]/, key);
  }
});

test('source play badge uses i18n instead of hardcoded Chinese', () => {
  assert.match(badgeSrc, /video_category_manage\.source_play_badge/);
  assert.doesNotMatch(badgeSrc, /源文件播放/);
  assert.equal(es.video_category_manage.source_play_badge, 'Original');
});
