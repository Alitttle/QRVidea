/**
 * PQYO-22483: RTE smart-rewrite dialog follows UI language.
 * Run: timeout 20s node --test --test-timeout=10000 tests/rte-llm-toolbar-i18n.test.js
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
  'llm_title',
  'llm_source_label',
  'llm_source_placeholder',
  'llm_prompt_label',
  'llm_prompt_placeholder',
  'llm_generate',
  'llm_generating',
  'llm_result_label',
  'llm_result_placeholder',
  'llm_cancel',
  'llm_apply',
  'llm_request_failed'
];

const HARDCODED = ['智能改写文本', '提示词', '生成中…', '请求失败，请稍后重试'];

test('smart-rewrite locale keys exist in Spanish and are not Chinese', () => {
  for (const key of KEYS) {
    const esVal = es.custom_page_editor[key];
    const zhVal = zh.custom_page_editor[key];
    assert.equal(typeof esVal, 'string', key);
    assert.notEqual(esVal, zhVal, key);
    assert.doesNotMatch(esVal, /[\u4e00-\u9fff]/, key);
  }
});

test('rte-toolbar wires llm keys and drops hardcoded Chinese chrome', () => {
  const src = readFileSync(
    join(root, 'src/pages/custom-page/components/rte-toolbar.vue'),
    'utf8'
  );
  for (const phrase of HARDCODED) {
    assert.doesNotMatch(
      src,
      new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      phrase
    );
  }
  assert.match(src, /custom_page_editor\.llm_title/);
  assert.match(src, /custom_page_editor\.llm_generate/);
});
