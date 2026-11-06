/**
 * 首页生成器：五类内容入口、真实产出链路与既有导航共存。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

test('studio exposes the five content types with real handlers', () => {
  const vue = read('src/pages/overview/components/HomeGeneratorStudio.vue');
  for (const id of ['link', 'image', 'video', 'audio', 'file']) {
    assert.ok(vue.includes("id: '" + id + "'"), 'missing tab ' + id);
  }
  assert.match(vue, /import QRCodeStyling from 'qr-code-styling'/);
  assert.match(vue, /getRawData\(kind\)/);
  assert.match(vue, /buildMediaPage\(/);
  assert.match(vue, /buildLinkPage\(/);
  assert.match(vue, /rememberShareRecord\(/);
  assert.match(vue, /URL\.createObjectURL\(file\)/);
  assert.match(vue, /HARD_LIMIT/);
  assert.doesNotMatch(vue, /MAX_BYTES/);
  assert.doesNotMatch(vue, /8 \* 1024 \* 1024/);
});

test('copy covers every locale with the same keys', () => {
  const copy = read('src/pages/overview/home-gen-copy.ts');
  const langs = ['ZH_CN', 'ZH_TW', 'EN_US', 'ES_ES', 'JA_JP', 'KO_KR'];
  for (const lang of langs) {
    assert.match(copy, new RegExp('const ' + lang + ': HomeGenCopy'));
  }
  for (const key of [
    'generate',
    'downloadPng',
    'downloadPage',
    'downloadOriginal',
    'localNote',
    'shareMissing'
  ]) {
    const count = (copy.match(new RegExp('\\b' + key + ':(?![ ]string)', 'g')) || []).length;
    assert.ok(count >= 6, key + ' must exist in all six locales');
  }
});

test('home keeps the studio plus every pre-existing section', () => {
  const home = read('src/pages/overview/index.vue');
  assert.match(home, /<home-generator-studio \/>/);
  assert.match(home, /<home-global-search \/>/);
  assert.match(home, /home-hero__actions/);
  assert.match(home, /merchant-readiness-section/);
  assert.match(home, /home-section home-growth/);
  assert.match(home, /home-section home-help/);
});

test('local share route is registered and resolves payloads', () => {
  const router = read('src/router/index.ts');
  assert.match(router, /path: '\/tools\/share\/:id'/);
  const store = read('src/utils/local-share-store.ts');
  assert.match(store, /rememberShareRecord/);
  assert.match(store, /readShareRecord/);
  assert.match(store, /indexedDB\.open/);
  const view = read('src/pages/tools/share-view.vue');
  assert.match(view, /readShareRecord\(id\)/);
  assert.match(view, /share-view__card--empty/);
});
