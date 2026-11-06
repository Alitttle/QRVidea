/**
 * Spanish video manage page: default folder + action chrome must not stay zh/en stubs.
 * Run: timeout 60s node --test --test-timeout=10000 tests/video-manage-es-locale.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const localesDir = join(__dirname, '../src/intl/locales');
const es = JSON.parse(readFileSync(join(localesDir, 'es_ES.json'), 'utf8'));
const en = JSON.parse(readFileSync(join(localesDir, 'en_US.json'), 'utf8'));
const zh = JSON.parse(readFileSync(join(localesDir, 'zh_CN.json'), 'utf8'));
const helperSrc = readFileSync(
  join(__dirname, '../src/tools/localize-video-category-label.ts'),
  'utf8'
);
const videoIndexSrc = readFileSync(
  join(__dirname, '../src/pages/secure-video/index.vue'),
  'utf8'
);

test('video_page default_category is Spanish and distinct from zh/en', () => {
  assert.equal(es.video_page.default_category, 'Categoría predeterminada');
  assert.notEqual(
    es.video_page.default_category,
    zh.video_page.default_category
  );
  assert.notEqual(
    es.video_page.default_category,
    en.video_page.default_category
  );
});

test('video_page new_folder fits sidebar (short Spanish chrome)', () => {
  assert.ok(es.video_page.new_folder.length <= 12);
  assert.notEqual(es.video_page.new_folder, 'Nueva carpeta');
  assert.match(es.video_page.new_folder, /Carpeta/i);
});

test('video_list.col_actions is shortened for Spanish layout', () => {
  assert.equal(es.video_list.col_actions, 'Acciones');
  assert.ok(
    es.video_list.col_actions.length < en.video_list.col_actions.length
  );
});

test('localize helper treats cataid 1 / 默认分类 as default', () => {
  assert.match(helperSrc, /String\(id\) === '1'/);
  assert.match(helperSrc, /默认分类/);
  assert.match(helperSrc, /video_page\.default_category/);
});

test('video manage page uses localize helper and wider sidebar', () => {
  assert.match(videoIndexSrc, /localizeVideoCategoryLabel/);
  assert.match(videoIndexSrc, /width:\s*240px/);
  assert.match(videoIndexSrc, /grid-template-columns:\s*240px/);
});
