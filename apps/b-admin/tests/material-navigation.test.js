import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();
const read = (relativePath) =>
  fs.readFileSync(path.join(root, relativePath), 'utf8');

test('material library navigation exposes management and category entries', () => {
  const sidebar = read('src/layout/components/app-nav-bar/sidebar-nav.ts');
  const header = read('src/layout/components/app-header-nav.vue');

  assert.match(sidebar, /title: t\('nav_sidebar\.material'\)/);
  assert.match(sidebar, /title: t\('nav_sidebar\.material_manage'\)/);
  assert.match(sidebar, /title: t\('nav_sidebar\.material_categories'\)/);
  assert.match(sidebar, /query: \{ view: 'categories' \}/);
  assert.match(header, /resolveNavTarget\(child\)/);
  assert.match(header, /currentQuery/);
});

test('material category view keeps category management visible', () => {
  const material = read('src/pages/material/index.vue');

  assert.match(material, /const isCategoryView = computed/);
  assert.match(material, /nav_sidebar\.material_categories/);
  assert.match(material, /nav_sidebar\.material_manage/);
  assert.match(material, /class="group-header"/);
  assert.match(material, /@click="handleAddGroup\(\)"/);
  assert.match(material, /material-page--categories/);
  assert.match(
    material,
    /routeView\.value = String\(to\.query\?\.view \|\| ''\)/
  );
});

test('material navigation labels exist in every supported locale', () => {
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
    assert.equal(
      typeof locale.nav_sidebar.material_manage,
      'string',
      `${language} is missing nav_sidebar.material_manage`
    );
    assert.equal(
      typeof locale.nav_sidebar.material_categories,
      'string',
      `${language} is missing nav_sidebar.material_categories`
    );
  }
});
