/**
 * PQYO-22908 需求3：后台「专栏防录屏配置」纯逻辑契约 + 页面/弹窗接线验收测试。
 *
 * 契约来源：docs/execution-plan.md §2.1（JSON 形状）/ §3.1（表单行）/ §3.2（弹窗）
 * / §3.4（API 层）+ 根 CONTEXT.md D5（默认关闭）/ D6（两分支第三选项）/ D7（预览 1:1 复用）
 * / D8（? 文案=全专栏生效+参数入口）+ run.json design.extracted（行/弹窗形态）。
 *
 * 纯函数模块约定路径：src/tools/column-anti-record.ts
 * （计划 §3 未点名纯函数模块路径；沿用需求1 先例 src/tools/column-appearance-style.ts
 * 的 tools/ 约定。若 CodingAgent 落地到别处，需同步本文件 import 并报主代理。）
 *
 * 表单 model 形状与点播弹窗 anti-record-settings-dialog.vue 的 form 同构
 * （enabled 'Y'/'N' + type marquee/watermark + 两分支参数），提交时经
 * buildColumnAntiRecordPayload 映射为 §2.1 的服务端 JSON（enabled 布尔）。
 *
 * 实现落地前为红。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  COLUMN_ANTI_RECORD_CONTENT_TYPES,
  buildColumnAntiRecordPayload,
  columnAntiRecordSaveErrorKey,
  createColumnAntiRecordFormDefault,
  resolveColumnAntiRecordForm
} from '../src/tools/column-anti-record.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const readRepo = (rel: string) =>
  readFileSync(join(__dirname, '..', rel), 'utf8');

test('内容类型三选项（D6）：fixed / nickname / nicknamePhone', () => {
  assert.deepEqual(COLUMN_ANTI_RECORD_CONTENT_TYPES, [
    'fixed',
    'nickname',
    'nicknamePhone'
  ]);
});

test('新建默认关闭（D5）+ 参数默认值对齐点播弹窗', () => {
  const form = createColumnAntiRecordFormDefault();
  assert.equal(form.enabled, 'N');
  assert.equal(form.type, 'marquee');
  // 与点播 anti-record-settings-dialog.vue 的 form 默认值一致
  assert.equal(form.marqueeType, 'fixed');
  assert.equal(form.marquee, '');
  assert.equal(form.marqueeFontSize, 22);
  assert.equal(form.marqueeFontColor, '#000000');
  assert.equal(form.marqueeOpacity, 80);
  assert.equal(form.marqueeShowMode, 'roll');
  assert.equal(form.marqueeSpeed, '270');
  assert.equal(form.marqueeDoubleEnabled, 'N');
  assert.equal(form.watermarkType, 'fixed');
  assert.equal(form.watermarkContent, '');
  assert.equal(form.watermarkFontSize, 'middle');
  assert.equal(form.watermarkOpacity, 30);
});

test('回显：null/缺省 → 默认关闭（D5 存量零感知）', () => {
  assert.equal(resolveColumnAntiRecordForm(null).enabled, 'N');
  assert.equal(resolveColumnAntiRecordForm(undefined).enabled, 'N');
  assert.equal(resolveColumnAntiRecordForm({}).enabled, 'N');
  assert.equal(resolveColumnAntiRecordForm({ antiRecord: null }).enabled, 'N');
});

test('回显：按库值回显（编辑态）', () => {
  const form = resolveColumnAntiRecordForm({
    antiRecord: {
      enabled: true,
      type: 'watermark',
      watermarkType: 'nicknamePhone',
      watermarkFontSize: 'large',
      watermarkOpacity: 55
    }
  });
  assert.equal(form.enabled, 'Y');
  assert.equal(form.type, 'watermark');
  assert.equal(form.watermarkType, 'nicknamePhone');
  assert.equal(form.watermarkFontSize, 'large');
  assert.equal(form.watermarkOpacity, 55);
});

test('回显：异常值兜底（type / contentType 未知回落，不抛异常）', () => {
  const form = resolveColumnAntiRecordForm({
    antiRecord: { enabled: true, type: 'bogus', marqueeType: 'bogus' }
  });
  assert.equal(form.enabled, 'Y');
  assert.equal(form.type, 'marquee');
  assert.equal(form.marqueeType, 'fixed');
});

test('校验：关闭态不校验内容；昵称/昵称+手机号不要求内容', () => {
  assert.equal(
    columnAntiRecordSaveErrorKey({
      enabled: 'N',
      type: 'marquee',
      marqueeType: 'fixed',
      marquee: ''
    }),
    null
  );
  assert.equal(
    columnAntiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'marquee',
      marqueeType: 'nickname',
      marquee: ''
    }),
    null
  );
  assert.equal(
    columnAntiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'watermark',
      watermarkType: 'nicknamePhone',
      watermarkContent: ''
    }),
    null
  );
});

test('校验：fixed 内容必填，文案 key 复用点播词条（§3.1 对齐点播弹窗校验文案）', () => {
  assert.equal(
    columnAntiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'marquee',
      marqueeType: 'fixed',
      marquee: '   '
    }),
    'anti_record.content_required'
  );
  assert.equal(
    columnAntiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'watermark',
      watermarkType: 'fixed',
      watermarkContent: ''
    }),
    'anti_record.watermark_content_required'
  );
  assert.equal(
    columnAntiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'marquee',
      marqueeType: 'fixed',
      marquee: '有内容'
    }),
    null
  );
});

test('payload：关闭 → 仅 { enabled: false }（§2.2 显式关闭语义）', () => {
  const form = createColumnAntiRecordFormDefault();
  assert.deepEqual(buildColumnAntiRecordPayload(form), { enabled: false });
});

test('payload：开启跑马灯 → §2.1 JSON 形状（enabled 布尔 + 同名字段）', () => {
  const payload = buildColumnAntiRecordPayload({
    ...createColumnAntiRecordFormDefault(),
    enabled: 'Y',
    type: 'marquee',
    marqueeType: 'nicknamePhone',
    marqueeFontSize: 24,
    marqueeFontColor: '#ff0000',
    marqueeOpacity: 70,
    marqueeShowMode: 'flicker',
    marqueeSpeed: '140',
    marqueeDoubleEnabled: 'Y'
  });
  assert.equal(payload.enabled, true);
  assert.equal(payload.type, 'marquee');
  assert.equal(payload.marqueeType, 'nicknamePhone');
  assert.equal(payload.marqueeFontSize, 24);
  assert.equal(payload.marqueeFontColor, '#ff0000');
  assert.equal(payload.marqueeOpacity, 70);
  assert.equal(payload.marqueeShowMode, 'flicker');
  assert.equal(payload.marqueeSpeed, '140');
  assert.equal(payload.marqueeDoubleEnabled, 'Y');
  // 跑马灯分支不带水印字段（字段名与 video_pool.ext 同名同义，§2.1）
  assert.equal('watermarkType' in payload, false);
});

test('payload：开启水印 → 水印字段齐全且不带跑马灯字段', () => {
  const payload = buildColumnAntiRecordPayload({
    ...createColumnAntiRecordFormDefault(),
    enabled: 'Y',
    type: 'watermark',
    watermarkType: 'fixed',
    watermarkContent: '酷播云',
    watermarkFontSize: 'large',
    watermarkOpacity: 30
  });
  assert.equal(payload.enabled, true);
  assert.equal(payload.type, 'watermark');
  assert.equal(payload.watermarkType, 'fixed');
  assert.equal(payload.watermarkContent, '酷播云');
  assert.equal(payload.watermarkFontSize, 'large');
  assert.equal(payload.watermarkOpacity, 30);
  assert.equal('marqueeType' in payload, false);
});

test('payload：fixed 分支内容随类型下发，昵称类内容置空', () => {
  const fixed = buildColumnAntiRecordPayload({
    ...createColumnAntiRecordFormDefault(),
    enabled: 'Y',
    type: 'marquee',
    marqueeType: 'fixed',
    marquee: '固定文案'
  });
  assert.equal(fixed.marquee, '固定文案');

  const nickname = buildColumnAntiRecordPayload({
    ...createColumnAntiRecordFormDefault(),
    enabled: 'Y',
    type: 'marquee',
    marqueeType: 'nicknamePhone',
    marquee: '残留内容'
  });
  assert.equal(nickname.marquee, '');
});

test('create.vue 接线：防录屏行在外观风格之后、保存之前（图3 位置）', () => {
  const vue = readRepo('src/pages/video-column/create.vue');

  // 纯函数模块与弹窗组件被页面引用
  assert.match(vue, /column-anti-record/);
  assert.match(vue, /column-anti-record-dialog/);

  // 行标签 / ? tooltip / 行内注记 / 参数设置按钮 / 开启关闭 radio 的 i18n key
  assert.match(vue, /video_column_create\.field_anti_record/);
  assert.match(vue, /video_column_create\.anti_record_tip/);
  assert.match(vue, /video_column_create\.anti_record_note/);
  assert.match(vue, /video_column_create\.btn_anti_record_settings/);
  assert.match(vue, /video_column_create\.anti_record_on/);
  assert.match(vue, /video_column_create\.anti_record_off/);

  // 必填标记 + pwc label-tooltip 悬停 tip
  const rowBlock = vue.match(/field_anti_record[\s\S]{0,900}?anti_record_note/);
  assert.ok(rowBlock, '防录屏行应包含标签与行内注记');
  assert.match(rowBlock![0], /required/);
  assert.match(
    rowBlock![0],
    /:label-tooltip="t\('video_column_create\.anti_record_tip'\)"/
  );

  // 位置：外观风格行之后、保存按钮之前
  const styleIdx = vue.indexOf('field_appearance_style');
  const antiIdx = vue.indexOf('field_anti_record');
  const saveIdx = vue.indexOf('video_column_create.btn_save');
  assert.ok(styleIdx >= 0, 'create.vue 应保留外观风格行（需求1）');
  assert.ok(antiIdx > styleIdx, '防录屏行应在外观风格行之后');
  assert.ok(saveIdx > antiIdx, '防录屏行应在保存按钮之前');
});

test('create.vue 接线：保存 payload 带 antiRecord（§3.1 / §3.4）', () => {
  const vue = readRepo('src/pages/video-column/create.vue');
  assert.match(vue, /buildColumnAntiRecordPayload/);
  assert.match(vue, /antiRecord/);
});

test('弹窗组件：新文件自包含表单 + 复用点播预览与词条（§3.2 / D7）', () => {
  const dialog = readRepo(
    'src/pages/video-column/components/column-anti-record-dialog.vue'
  );

  // 复用（import，不复制）点播三端预览组件
  assert.match(dialog, /anti-record-preview-overlay/);
  assert.match(
    dialog,
    /@\/pages\/secure-video\/components\/anti-record-preview-overlay/
  );
  // 复用全部 anti_record.* 词条（含新增第三选项词条）
  assert.match(dialog, /anti_record\.dialog_title/);
  assert.match(dialog, /anti_record\.content_nickname_phone/);
  // 弹窗内自带总开关，与行 radio 双向同步（§3.1）
  assert.match(dialog, /anti_record\.enable_label/);
  assert.match(dialog, /plv-switch/);
  // 保存 = 写回表单 model，不直接调接口（§3.2）
  assert.match(dialog, /emit\(\s*'save'/);
  assert.doesNotMatch(dialog, /createVideoColumnApi|updateVideoColumnApi/);

  // D6：跑马灯、水印两分支都提供第三选项「昵称+手机号」
  const marqueeSection = dialog.match(
    /marqueeType = 'fixed'[\s\S]*?watermarkType = 'fixed'/
  );
  const watermarkSection = dialog.match(/watermarkType = 'fixed'[\s\S]*$/);
  assert.ok(marqueeSection, '跑马灯分支内容类型 radio 应存在');
  assert.match(marqueeSection![0], /marqueeType = 'nicknamePhone'/);
  assert.ok(watermarkSection, '水印分支内容类型 radio 应存在');
  assert.match(watermarkSection![0], /watermarkType = 'nicknamePhone'/);
  // 选中第三选项时显示 tip（新词条）
  assert.match(dialog, /anti_record\.marquee_nickname_phone_tip/);
  assert.match(dialog, /anti_record\.watermark_nickname_phone_tip/);
});

test('点播弹窗零回归（§1 / D3 原则）：secure-video 弹窗不出现第三选项', () => {
  const vodDialog = readRepo(
    'src/pages/secure-video/components/anti-record-settings-dialog.vue'
  );
  assert.doesNotMatch(vodDialog, /nicknamePhone/);
  assert.doesNotMatch(vodDialog, /content_nickname_phone/);
});

test('apis/video-column.ts：三个契约类型都带 antiRecord（§3.4）', () => {
  const api = readRepo('src/apis/video-column.ts');

  const itemBody = api.match(/export interface VideoColumnItem \{[\s\S]*?\n\}/);
  const createBody = api.match(
    /export interface CreateVideoColumnParams \{[\s\S]*?\n\}/
  );
  const updateBody = api.match(
    /export interface UpdateVideoColumnParams \{[\s\S]*?\n\}/
  );

  assert.ok(itemBody, 'VideoColumnItem 接口应存在');
  assert.ok(createBody, 'CreateVideoColumnParams 接口应存在');
  assert.ok(updateBody, 'UpdateVideoColumnParams 接口应存在');
  assert.match(itemBody![0], /antiRecord/);
  assert.match(createBody![0], /antiRecord/);
  assert.match(updateBody![0], /antiRecord/);
});
