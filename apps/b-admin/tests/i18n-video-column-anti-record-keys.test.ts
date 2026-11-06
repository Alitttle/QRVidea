/**
 * PQYO-22908 需求3：后台「专栏防录屏」i18n 词条验收测试（5 语言齐全）。
 *
 * 契约来源：docs/execution-plan.md §3.1 / §3.3 + 根 CONTEXT.md D6 / D8
 * + run.json design.extracted（行内注记原文）/ design.note（D8 = 全专栏生效+参数入口）。
 *
 * 新增词条（前缀 video_column_create. 与 anti_record.）：
 * - video_column_create.field_anti_record 行标签「防录屏」
 * - video_column_create.anti_record_tip ? 提示（D8）
 * - video_column_create.anti_record_note 行内注记（设计稿原文）
 * - video_column_create.btn_anti_record_settings [参数设置] 按钮
 * - video_column_create.anti_record_on / anti_record_off 行 radio
 * - anti_record.content_nickname_phone 第三选项（D6）
 * - anti_record.marquee_nickname_phone_tip / watermark_nickname_phone_tip 两分支 tip（D6）
 * - anti_record.column_scope_tip 弹窗内专栏专属提示（全专栏生效）
 *
 * 注意：D8 的完整文案未写入根 CONTEXT.md（仅 run.json design.note 一句话摘要），
 * 故 zh_CN 只断言语义关键词（含「专栏」），不断言整句；整句以 Operator 确认为准。
 * 实现落地前为红。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

const LOCALES = ['zh_CN', 'en_US', 'zh_TW', 'ja_JP', 'ko_KR'] as const;

const COLUMN_KEYS = [
  'field_anti_record',
  'anti_record_tip',
  'anti_record_note',
  'btn_anti_record_settings',
  'anti_record_on',
  'anti_record_off'
];

const ANTI_RECORD_KEYS = [
  'content_nickname_phone',
  'marquee_nickname_phone_tip',
  'watermark_nickname_phone_tip',
  'column_scope_tip'
];

/** 点播既有词条回归护栏（§1：已发链路零改动） */
const VOD_REGRESSION_KEYS = [
  'dialog_title',
  'enable_label',
  'type_label',
  'type_marquee',
  'type_watermark',
  'content_type',
  'content_fixed',
  'content_nickname',
  'content_required',
  'watermark_content_required',
  'marquee_nickname_tip',
  'watermark_nickname_tip',
  'preview_mobile_v',
  'preview_mobile_h',
  'preview_pc',
  'save'
];

const ZH_COLUMN_EXPECTED: Record<string, string> = {
  field_anti_record: '防录屏',
  anti_record_note: '（注：防录屏 [开启] 后，视频全屏仅支持网页页面内全屏）',
  btn_anti_record_settings: '参数设置',
  anti_record_on: '开启',
  anti_record_off: '关闭'
};

function loadBlock(locale: string, blockName: string): Record<string, unknown> {
  const path = join(__dirname, `../src/intl/locales/${locale}.json`);
  const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
    string,
    Record<string, unknown>
  >;
  const block = json[blockName];
  assert.ok(block, `${locale} 缺少 ${blockName} 词条块`);
  return block;
}

test('video_column_create 防录屏词条在 5 个语言包中都存在且非空', () => {
  for (const locale of LOCALES) {
    const block = loadBlock(locale, 'video_column_create');
    for (const key of COLUMN_KEYS) {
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

test('anti_record 新增词条在 5 个语言包中都存在且非空（D6 第三选项 + tip）', () => {
  for (const locale of LOCALES) {
    const block = loadBlock(locale, 'anti_record');
    for (const key of ANTI_RECORD_KEYS) {
      const value = block[key];
      assert.equal(
        typeof value,
        'string',
        `${locale}.anti_record.${key} 缺失或非字符串`
      );
      assert.ok(
        (value as string).trim().length > 0,
        `${locale}.anti_record.${key} 为空串`
      );
    }
  }
});

test('zh_CN 行文案与设计稿/决策一致', () => {
  const block = loadBlock('zh_CN', 'video_column_create');
  for (const key of Object.keys(ZH_COLUMN_EXPECTED)) {
    assert.equal(block[key], ZH_COLUMN_EXPECTED[key]);
  }
});

test('zh_CN ? 提示含「专栏」语义（D8 = 全专栏生效 + 参数入口）', () => {
  const block = loadBlock('zh_CN', 'video_column_create');
  const tip = String(block['anti_record_tip']);
  assert.match(tip, /专栏/);
});

test('zh_CN 第三选项与两分支 tip 含昵称/手机号语义（D4 / D6）', () => {
  const block = loadBlock('zh_CN', 'anti_record');
  assert.equal(block['content_nickname_phone'], '昵称+手机号');
  for (const key of [
    'marquee_nickname_phone_tip',
    'watermark_nickname_phone_tip'
  ]) {
    const value = String(block[key]);
    assert.match(value, /昵称/);
    assert.match(value, /手机号/);
  }
  // 弹窗内专栏专属提示：说明对本专栏所有视频生效
  assert.match(String(block['column_scope_tip']), /专栏/);
});

test('点播既有 anti_record 词条零回归（§1）', () => {
  for (const locale of LOCALES) {
    const block = loadBlock(locale, 'anti_record');
    for (const key of VOD_REGRESSION_KEYS) {
      const value = block[key];
      assert.equal(
        typeof value,
        'string',
        `${locale}.anti_record.${key} 被误删或非字符串`
      );
      assert.ok(
        (value as string).trim().length > 0,
        `${locale}.anti_record.${key} 为空串`
      );
    }
  }
});

test('zh_CN 点播既有词条文案未被改写（抽样）', () => {
  const block = loadBlock('zh_CN', 'anti_record');
  assert.equal(block['dialog_title'], '防录屏设置');
  assert.equal(block['content_fixed'], '固定值');
  assert.equal(block['content_nickname'], '用户昵称');
  assert.equal(block['marquee_nickname_tip'], '跑马灯将显示观看者的昵称');
  assert.equal(block['watermark_nickname_tip'], '水印将显示观看者的昵称');
});
