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
  assert.match(vue, /getRawData\('png'\)/);
  assert.match(vue, /getRawData\('svg'\)/);
  assert.match(vue, /buildMediaPage\(/);
  assert.match(vue, /buildLinkPage\(/);
  assert.match(vue, /saveContentLink\(/);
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
    'videoShareFailed',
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
  assert.match(home, /<merchant-tutorial-dialog/);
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

test('the generator uploads video and image files to the remote share page', () => {
  const studio = read('src/pages/overview/components/HomeGeneratorStudio.vue');
  const viewer = read('src/pages/tools/share-view.vue');
  const remote = read('src/utils/overview-video-share.ts');
  assert.match(studio, /uploadContent\(file, request\.signal\)/);
  assert.doesNotMatch(studio, /rememberShareRecord\(/);
  assert.match(studio, /appBase\(\) \+ '#\/tools\/share\/' \+ id/);
  assert.match(studio, /openAuthEntry\('login', router\.currentRoute\.fullPath\)/);
  assert.match(viewer, /readSharedMedia\(id, remoteRequest\.signal\)/);
  assert.match(remote, /credentials: 'omit'/);
});

test('quick create keeps a draft on the workspace route when an expired member signs in', () => {
  const router = read('src/router/index.ts');
  const studio = read('src/pages/overview/components/HomeGeneratorStudio.vue');
  const trialEntry = read('public/trial-integration.js');
  assert.match(router, /if \(to\.path === '\/'\) \{\s*next\(\{ path: '\/secure\/overview'/);
  assert.match(router, /if \(!getStoredAuthToken\(\)\) \{\s*if \(\s*isContentManagementPath\(to\.path\) \|\|\s*to\.path === '\/secure\/overview'/);
  assert.match(studio, /if \(token && !generating && resumeAfterSignIn\.value\) void generate\(\)/);
  assert.match(trialEntry, /dispatchEvent\(new Event\('qrveo:auth-token-change'\)\)/);
});
