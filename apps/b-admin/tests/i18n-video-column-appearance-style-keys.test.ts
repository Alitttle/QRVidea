/**
 * PQYO-22908 需求1：后台「外观风格」i18n 词条验收测试（5 语言齐全）。
 *
 * 契约来源：docs/execution-plan.md §3.4 + 根 CONTEXT.md D3（标签以设计图为准）
 * + run.json design.extracted.tooltip_text（zh tooltip 文案）。
 * 实现落地前为红。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

const LOCALES = ['zh_CN', 'en_US', 'zh_TW', 'ja_JP', 'ko_KR'] as const;

const KEYS = [
  'field_appearance_style',
  'appearance_style_tip',
  'style_white',
  'style_deep_blue',
  'style_red',
  'style_gold',
  'style_white_slide',
  'style_in_use'
];

const ZH_EXPECTED: Record<string, string> = {
  field_appearance_style: '外观风格',
  appearance_style_tip: '请选择适合您的外观风格。',
  style_white: '白色',
  style_deep_blue: '深蓝',
  style_red: '红色',
  style_gold: '金色',
  style_white_slide: '白色(滑动切换)',
  style_in_use: '使用中'
};

function loadLocale(locale: string): Record<string, unknown> {
  const path = join(__dirname, `../src/intl/locales/${locale}.json`);
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
}

function getBlock(locale: string): Record<string, unknown> {
  const json = loadLocale(locale);
  const block = (json as Record<string, Record<string, unknown>>)[
    'video_column_create'
  ];
  assert.ok(block, `${locale} 缺少 video_column_create 词条块`);
  return block;
}

test('外观风格词条在 5 个语言包中都存在且非空', () => {
  for (const locale of LOCALES) {
    const block = getBlock(locale);
    for (const key of KEYS) {
      const value = block[key];
      assert.equal(
        typeof value,
        'string',
        `${locale}.video_column_create.${key} 缺失或非字符串`
      );
      assert.ok(
        (value as string).trim().length > 0,
        `${locale}.video_column_create.${key} 为空串`
      );
    }
  }
});

test('zh_CN 词条文案与决策一致（D3 标签 + 需求2 纳入的唯一 tooltip）', () => {
  const block = getBlock('zh_CN');
  for (const key of KEYS) {
    assert.equal(block[key], ZH_EXPECTED[key]);
  }
});

test('选项标签不使用单子文字的「蓝色」（D3 弃用）', () => {
  for (const locale of LOCALES) {
    const block = getBlock(locale);
    assert.notEqual(block['style_deep_blue'], '蓝色');
  }
});
