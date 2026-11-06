/**
 * Custom-page editor error toasts must use i18n (Spanish, not leftover Chinese).
 * Run: timeout 20s node --test --test-timeout=10000 tests/custom-page-editor-toast-i18n.test.js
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
const en = JSON.parse(
  readFileSync(join(root, 'src/intl/locales/en_US.json'), 'utf8')
);

const TOAST_KEYS = [
  'toast_name_required',
  'toast_load_page_failed',
  'toast_save_ok',
  'toast_publish_ok',
  'toast_publish_failed',
  'toast_load_categories_failed',
  'toast_load_columns_failed',
  'toast_load_template_detail_failed',
  'toast_copy_failed'
];

const SOURCE_FILES = [
  'src/pages/custom-page/editor.vue',
  'src/pages/custom-page/components/category-selector-dialog.vue',
  'src/pages/custom-page/components/column-selector-dialog.vue',
  'src/pages/custom-page/components/form-template-selector-dialog.vue',
  'src/pages/custom-page/components/rte-toolbar.vue',
  'src/pages/custom-page/plugins/material-select-handler.ts',
  'src/pages/custom-page/plugins/category-grid-detail.ts',
  'src/pages/custom-page/plugins/category-card-templates.ts'
];

const HARDCODED_TOASTS = [
  '请输入页面名称',
  '加载页面数据失败',
  '发布失败',
  '加载分类列表失败',
  '加载专栏列表失败',
  '加载模板详情失败',
  '视频ID无效',
  '加载内容失败'
];

test('custom_page_editor toast keys exist in es/zh/en and Spanish is not Chinese', () => {
  for (const key of TOAST_KEYS) {
    const esVal = es.custom_page_editor[key];
    const zhVal = zh.custom_page_editor[key];
    const enVal = en.custom_page_editor[key];
    assert.equal(typeof esVal, 'string', key);
    assert.ok(esVal.length > 0, key);
    assert.notEqual(esVal, zhVal, key);
    assert.notEqual(esVal, enVal, key);
    assert.doesNotMatch(esVal, /[\u4e00-\u9fff]/, key);
  }
});

test('custom-page editor sources do not hardcode Chinese toast copy', () => {
  for (const rel of SOURCE_FILES) {
    const src = readFileSync(join(root, rel), 'utf8');
    for (const phrase of HARDCODED_TOASTS) {
      assert.doesNotMatch(
        src,
        new RegExp(phrase),
        `${rel} still has ${phrase}`
      );
    }
    assert.match(
      src,
      /custom_page_editor\.toast_/,
      `${rel} should call custom_page_editor.toast_*`
    );
  }
});
