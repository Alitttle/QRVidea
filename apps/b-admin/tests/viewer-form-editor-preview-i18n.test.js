/**
 * PQYO-22481: canvas preview after applying a lead-capture preset must follow UI language.
 * Run: timeout 20s node --test --test-timeout=10000 tests/viewer-form-editor-preview-i18n.test.js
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
  'vf_title',
  'vf_hint',
  'vf_sheet_hint',
  'vf_fill',
  'vf_submit',
  'vf_subtitle',
  'vf_upload_image',
  'vf_region_ph'
];

const HARDCODED = [
  '请双击模块',
  '填写信息',
  '请填写以下信息',
  '+ 上传图片',
  '省 / 市 / 区'
];

test('viewer-form canvas copy keys exist in Spanish and are not Chinese', () => {
  for (const key of KEYS) {
    const esVal = es.custom_page_editor[key];
    const zhVal = zh.custom_page_editor[key];
    assert.equal(typeof esVal, 'string', key);
    assert.notEqual(esVal, zhVal, key);
    assert.doesNotMatch(esVal, /[\u4e00-\u9fff]/, key);
  }
});

test('viewer-form plugin does not hardcode Chinese canvas chrome', () => {
  const src = readFileSync(
    join(root, 'src/pages/custom-page/plugins/viewer-form.ts'),
    'utf8'
  );
  for (const phrase of HARDCODED) {
    assert.doesNotMatch(
      src,
      new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      phrase
    );
  }
  assert.match(src, /getViewerFormCopy/);
  assert.match(src, /from '\.\/viewer-form-copy\.ts'/);
  assert.match(src, /data-cp-vf-copy="pqyo-22481"/);
});

test('viewer-form copy defaults to Spanish when localStorage is empty', async () => {
  const { getViewerFormCopy } = await import(
    '../src/pages/custom-page/plugins/viewer-form-copy.ts'
  );
  const copy = getViewerFormCopy();
  assert.equal(copy.title, es.custom_page_editor.vf_title);
  assert.doesNotMatch(copy.title, /[\u4e00-\u9fff]/);
  assert.doesNotMatch(copy.hint, /[\u4e00-\u9fff]/);
});
