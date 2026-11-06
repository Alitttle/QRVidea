import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();
const read = (relativePath) =>
  fs.readFileSync(path.join(root, relativePath), 'utf8');

test('home global search is mounted and uses real business APIs', () => {
  const overview = read('src/pages/overview/index.vue');
  const search = read(
    'src/pages/overview/components/HomeGlobalSearch.vue'
  );

  assert.match(overview, /<home-global-search \/>/);
  assert.match(search, /getVideoListApi/);
  assert.match(search, /getViewerListApi/);
  assert.match(search, /getCustomPageListApi/);
  assert.match(search, /Promise\.allSettled/);
  assert.match(search, /@keydown\.down\.prevent/);
  assert.match(search, /@keydown\.enter\.prevent/);
  assert.match(search, /search_placeholder/);
});

test('home search has complete locale copy', () => {
  const keys = [
    'search_placeholder',
    'search_quick_access',
    'search_results',
    'search_loading',
    'search_empty',
    'search_guest',
    'search_error',
    'search_clear'
  ];
  for (const language of [
    'zh_CN',
    'zh_TW',
    'en_US',
    'es_ES',
    'ja_JP',
    'ko_KR'
  ]) {
    const locale = JSON.parse(
      read(`src/intl/locales/${language}.json`)
    );
    for (const key of keys) {
      assert.equal(
        typeof locale.home_page[key],
        'string',
        `${language} is missing home_page.${key}`
      );
    }
  }
});

test('mobile guest header keeps direct login and register entry', () => {
  const header = read('src/layout/components/app-header-nav.vue');

  assert.match(header, /class="mobile-auth-entry"/);
  assert.match(header, /to="\/login"/);
  assert.match(header, /to="\/register"/);
  assert.match(
    header,
    /@media \(width <= 1180px\)[\s\S]*?\.mobile-auth-entry\s*\{[\s\S]*?display: inline-flex/
  );
});
