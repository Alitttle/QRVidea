/**
 * PQYO-22908 需求1：后台「外观风格」选择器 纯函数契约 + 页面接线验收测试。
 *
 * 契约来源：docs/execution-plan.md §3 + 根 CONTEXT.md D3 / D4 / D6 + run.json design.extracted。
 * 纯函数模块约定路径：src/tools/column-appearance-style.ts（计划 §3.6 要求抽出可测纯函数）。
 *
 * 实现落地前为红。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  APPEARANCE_STYLE_OPTIONS,
  APPEARANCE_STYLE_CREATE_DEFAULT,
  APPEARANCE_STYLE_FALLBACK,
  normalizeAppearanceStyle,
  resolveCreateInitialStyle,
  resolveEditInitialStyle,
  isAppearanceStyleInUse
} from '../src/tools/column-appearance-style.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const readRepo = (rel: string) =>
  readFileSync(join(__dirname, '..', rel), 'utf8');

test('APPEARANCE_STYLE_OPTIONS: 5 项、顺序与枚举值（D3）', () => {
  assert.deepEqual(
    APPEARANCE_STYLE_OPTIONS.map((o) => o.value),
    ['white', 'deepBlue', 'red', 'gold', 'whiteSlide']
  );
});

test('APPEARANCE_STYLE_OPTIONS: labelKey 指向 video_column_create.* i18n', () => {
  assert.deepEqual(
    APPEARANCE_STYLE_OPTIONS.map((o) => o.labelKey),
    [
      'style_white',
      'style_deep_blue',
      'style_red',
      'style_gold',
      'style_white_slide'
    ]
  );
});

test('APPEARANCE_STYLE_OPTIONS: 缩略图 hero 色带 = D6 hero-pad（whiteSlide 与 white 同浅灰白）', () => {
  assert.deepEqual(
    APPEARANCE_STYLE_OPTIONS.map((o) => o.thumbHeroColor.toUpperCase()),
    ['#F0F2F5', '#2275DD', '#A20A1F', '#FAF3E2', '#F0F2F5']
  );
});

test('默认值契约：新建 white（D4）、兜底 whiteSlide（D4）', () => {
  assert.equal(APPEARANCE_STYLE_CREATE_DEFAULT, 'white');
  assert.equal(APPEARANCE_STYLE_FALLBACK, 'whiteSlide');
  assert.equal(resolveCreateInitialStyle(), 'white');
});

test('normalizeAppearanceStyle: null/缺省/未知值 → whiteSlide', () => {
  assert.equal(normalizeAppearanceStyle(null), 'whiteSlide');
  assert.equal(normalizeAppearanceStyle(undefined), 'whiteSlide');
  assert.equal(normalizeAppearanceStyle(''), 'whiteSlide');
  assert.equal(normalizeAppearanceStyle('purple'), 'whiteSlide');
  assert.equal(normalizeAppearanceStyle('white-slide'), 'whiteSlide');
  assert.equal(normalizeAppearanceStyle(123), 'whiteSlide');
});

test('normalizeAppearanceStyle: 合法值原样返回', () => {
  assert.equal(normalizeAppearanceStyle('white'), 'white');
  assert.equal(normalizeAppearanceStyle('deepBlue'), 'deepBlue');
  assert.equal(normalizeAppearanceStyle('red'), 'red');
  assert.equal(normalizeAppearanceStyle('gold'), 'gold');
  assert.equal(normalizeAppearanceStyle('whiteSlide'), 'whiteSlide');
});

test('resolveEditInitialStyle: 按库值回显，存量/异常值兜底 whiteSlide（D4）', () => {
  assert.equal(resolveEditInitialStyle(null), 'whiteSlide');
  assert.equal(resolveEditInitialStyle(undefined), 'whiteSlide');
  assert.equal(resolveEditInitialStyle({}), 'whiteSlide');
  assert.equal(
    resolveEditInitialStyle({ appearanceStyle: null }),
    'whiteSlide'
  );
  assert.equal(
    resolveEditInitialStyle({ appearanceStyle: 'bogus' }),
    'whiteSlide'
  );
  assert.equal(resolveEditInitialStyle({ appearanceStyle: 'red' }), 'red');
  assert.equal(
    resolveEditInitialStyle({ appearanceStyle: 'whiteSlide' }),
    'whiteSlide'
  );
});

test('isAppearanceStyleInUse: 角标只跟「已保存值」走，新建态无角标', () => {
  // 新建态：没有已保存值 → 任何卡片都不挂角标
  assert.equal(isAppearanceStyleInUse('white', undefined), false);
  assert.equal(isAppearanceStyleInUse('whiteSlide', null), false);
  // 编辑态：角标在已保存值卡片上
  assert.equal(isAppearanceStyleInUse('whiteSlide', 'whiteSlide'), true);
  assert.equal(isAppearanceStyleInUse('white', 'whiteSlide'), false);
  assert.equal(isAppearanceStyleInUse('red', 'red'), true);
  // 用户改选未保存：角标仍留在已保存值上（与选中描边分离）
  assert.equal(isAppearanceStyleInUse('gold', 'whiteSlide'), false);
  assert.equal(isAppearanceStyleInUse('whiteSlide', 'whiteSlide'), true);
  // 已保存值异常时归一后再比
  assert.equal(isAppearanceStyleInUse('whiteSlide', 'bogus'), true);
  assert.equal(isAppearanceStyleInUse('white', 'bogus'), false);
});

test('create.vue 接线：外观风格行位于信息采集行之后、带 ? tooltip 与使用中角标', () => {
  const vue = readRepo('src/pages/video-column/create.vue');

  // 纯函数模块被页面引用
  assert.match(vue, /column-appearance-style/);
  // 5 卡片由选项表渲染
  assert.match(vue, /APPEARANCE_STYLE_OPTIONS/);
  // 行标签 / tooltip / 角标 i18n key
  assert.match(vue, /video_column_create\.field_appearance_style/);
  assert.match(vue, /video_column_create\.appearance_style_tip/);
  assert.match(vue, /video_column_create\.style_in_use/);
  // 悬停提示：pwc-form-item label-tooltip
  assert.match(
    vue,
    /:label-tooltip="t\('video_column_create\.appearance_style_tip'\)"/
  );
  // 位置：信息采集行之后
  const collectionIdx = vue.indexOf('field_form_collection');
  const styleIdx = vue.indexOf('field_appearance_style');
  assert.ok(collectionIdx >= 0, 'create.vue 应保留信息采集行');
  assert.ok(styleIdx > collectionIdx, '外观风格行应在信息采集行之后');
});

test('apis/video-column.ts：三个契约类型都带 appearanceStyle', () => {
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
  assert.match(itemBody![0], /appearanceStyle/);
  assert.match(createBody![0], /appearanceStyle/);
  assert.match(updateBody![0], /appearanceStyle/);
});
