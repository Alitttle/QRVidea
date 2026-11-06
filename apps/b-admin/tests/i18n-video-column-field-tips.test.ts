/**
 * PQYO-22908 需求2：上架设置区字段 ? 提示文案（5 语言齐全）。
 * zh 文案以 Teambition 单正文为准。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

const LOCALES = ['zh_CN', 'en_US', 'zh_TW', 'ja_JP', 'ko_KR'] as const;

const TIP_KEYS = [
  'publish_channel_tip',
  'shelf_time_tip',
  'access_tip',
  'form_collection_tip',
  'appearance_style_tip'
] as const;

const ZH_EXPECTED: Record<(typeof TIP_KEYS)[number], string> = {
  publish_channel_tip: '选择[web]时，用户订阅后直接可以观看。',
  shelf_time_tip: '立即上架表示用户保存发布后，内容将立即上架。',
  access_tip:
    '免费观看：用户订阅后直接观看；密码观看：用户订阅后需要输入正确的密码，才能观看；授权指定观看：用户订阅后，会要求输入授权观看的手机号',
  form_collection_tip:
    '信息采集常用于表单提交信息的场景，比如报名观看、登记观看等',
  appearance_style_tip: '请选择适合您的外观风格。'
};

function getBlock(locale: string): Record<string, unknown> {
  const path = join(__dirname, `../src/intl/locales/${locale}.json`);
  const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
    string,
    Record<string, unknown>
  >;
  const block = json.video_column_create;
  assert.ok(block, `${locale} 缺少 video_column_create 词条块`);
  return block;
}

test('需求2 tip 词条在 5 个语言包中都存在且非空', () => {
  for (const locale of LOCALES) {
    const block = getBlock(locale);
    for (const key of TIP_KEYS) {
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

test('zh_CN tip 文案与 Teambition 需求2 一致', () => {
  const block = getBlock('zh_CN');
  for (const key of TIP_KEYS) {
    assert.equal(block[key], ZH_EXPECTED[key]);
  }
});

test('create.vue 上架设置四字段与外观风格/防录屏均接线 pwc label-tooltip', () => {
  const vue = readFileSync(
    join(__dirname, '../src/pages/video-column/create.vue'),
    'utf8'
  );
  assert.match(vue, /pwc-form-wrap/);
  assert.match(vue, /pwc-form-item/);
  const tipKeys = [...TIP_KEYS, 'anti_record_tip'] as const;
  for (const key of tipKeys) {
    assert.match(
      vue,
      new RegExp(`:label-tooltip="t\\('video_column_create\\.${key}'\\)"`),
      `create.vue 未接线 label-tooltip ${key}`
    );
  }
  assert.doesNotMatch(vue, /#label-suffix/);
  assert.doesNotMatch(vue, /:tips-text=/);
  assert.doesNotMatch(vue, /plv-tooltip/);
  assert.doesNotMatch(vue, /weixinH5|channel_weixin_h5/);
});

test('ko_KR appearance_style_tip 使用正确敬语「선택하세요」', () => {
  const block = getBlock('ko_KR');
  assert.equal(block.appearance_style_tip, '적합한 외관 스타일을 선택하세요.');
});
