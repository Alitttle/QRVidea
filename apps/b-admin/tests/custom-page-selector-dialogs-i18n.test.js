/**
 * Column / lead-capture selector dialogs must use i18n (no leftover Chinese chrome).
 * Run: timeout 20s node --test --test-timeout=10000 tests/custom-page-selector-dialogs-i18n.test.js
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
const zh = JSON.parse(
  readFileSync(join(root, 'src/intl/locales/zh_CN.json'), 'utf8')
);

const KEYS = [
  'column_selector_title',
  'column_selector_search',
  'column_selector_create',
  'form_selector_title',
  'form_selector_search',
  'form_selector_create',
  'category_selector_title',
  'category_selector_empty',
  'category_selector_create',
  'category_selector_pick_hint',
  'selector_cancel',
  'selector_ok'
];

const FILES = [
  'src/pages/custom-page/components/column-selector-dialog.vue',
  'src/pages/custom-page/components/form-template-selector-dialog.vue',
  'src/pages/custom-page/components/category-selector-dialog.vue'
];

const HARDCODED = [
  '选择专栏',
  '选择信息采集模板',
  '选择内容分类',
  '暂无分类，请先创建内容分类',
  '请从左侧选择一个分类查看详情',
  '新建专栏',
  '新建采集',
  '输入专栏名称搜索',
  '输入表单名称搜索'
];

test('selector dialog keys exist in Spanish and are not Chinese', () => {
  for (const key of KEYS) {
    const esVal = es.custom_page_editor[key];
    const zhVal = zh.custom_page_editor[key];
    assert.equal(typeof esVal, 'string', key);
    assert.notEqual(esVal, zhVal, key);
    assert.doesNotMatch(esVal, /[\u4e00-\u9fff]/, key);
  }
});

test('selector dialog sources wire i18n and drop hardcoded Chinese chrome', () => {
  for (const rel of FILES) {
    const src = readFileSync(join(root, rel), 'utf8');
    for (const phrase of HARDCODED) {
      assert.doesNotMatch(
        src,
        new RegExp(phrase),
        `${rel} still has ${phrase}`
      );
    }
    assert.match(src, /useI18n\(\)/, `${rel} should call useI18n`);
    assert.match(
      src,
      /custom_page_editor\.(column_selector_title|form_selector_title|category_selector_title)/,
      `${rel} should bind dialog title`
    );
  }
});
