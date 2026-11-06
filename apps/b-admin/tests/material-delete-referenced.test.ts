/**
 * PQYO-23574：素材库删除的「专栏学习资料」关联提醒验收测试（源码级，node:test）。
 *
 * 契约来源：docs/execution-plan.md §5.4（素材库删除的关联提醒）+ §4.3.3（服务端 `force` 语义）
 * + §7.2 必写用例 + 根 CONTEXT.md D11。
 *
 * 行为契约：
 * - 删除接口返回 `success=false` 且 `data.referenced` 非空 → 弹确认弹层
 *   （该素材已被以下专栏引用：A、B）+「强制删除」/「取消」；
 * - 点「强制删除」→ 重新调删除接口并带 `force: true`；
 * - 点「取消」→ 关闭弹层，不改状态；
 * - 单个删除与批量删除两个入口都走这条链路。
 *
 * 模式沿用 tests/column-anti-record-config.test.ts（readFileSync + 正则/结构断言）。
 * 实现落地前为红。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const readRepo = (rel: string) =>
  readFileSync(join(__dirname, '..', rel), 'utf8');
const norm = (s: string) => s.replace(/\s+/g, ' ');

const MATERIAL_INDEX = 'src/pages/material/index.vue';
const MATERIAL_TYPES = 'src/types/material.ts';

test('BatchDeleteMaterialDto 新增可选 force（§5.1 / §4.3.3）', () => {
  const types = readRepo(MATERIAL_TYPES);
  const body = types.match(
    /export interface BatchDeleteMaterialDto \{[\s\S]*?\n\}/
  );
  assert.ok(body, 'BatchDeleteMaterialDto 应存在');
  assert.match(body![0], /materialIds\s*:\s*string\[\]/, '应保留 materialIds');
  assert.match(body![0], /force\??\s*:\s*boolean/, '应新增 force?: boolean');
});

test('material/index.vue：识别删除接口返回的 referenced 并弹出确认弹层（§5.4）', () => {
  const vue = readRepo(MATERIAL_INDEX);
  const n = norm(vue);

  assert.match(vue, /referenced/, '应读取响应 data.referenced');
  assert.match(
    n,
    /material_page\.delete_referenced_title/,
    '弹层标题词条 material_page.delete_referenced_title'
  );
  assert.match(
    n,
    /material_page\.delete_referenced_desc/,
    '弹层正文词条 material_page.delete_referenced_desc'
  );
  assert.match(
    n,
    /material_page\.delete_referenced_force/,
    '「强制删除」按钮词条'
  );
  assert.match(
    n,
    /material_page\.delete_referenced_cancel/,
    '「取消」按钮词条'
  );
  // 引用 > 5 条折叠
  assert.match(
    n,
    /material_page\.delete_referenced_more/,
    '超过 5 条折叠为「等 N 个专栏」词条'
  );
});

test('material/index.vue：「强制删除」路径重新调删除接口并带 force: true（§5.4）', () => {
  const vue = readRepo(MATERIAL_INDEX);
  const n = norm(vue);

  assert.match(n, /force:\s*true/, '强制删除必须显式带 force: true');
  // force 与批量删除接口在同一处理链里
  assert.match(
    n,
    /batchDeleteMaterialApi\([\s\S]{0,200}?force[\s\S]{0,80}?true|force[\s\S]{0,80}?true[\s\S]{0,200}?batchDeleteMaterialApi/,
    'force: true 应作用在 batchDeleteMaterialApi 调用上'
  );
});

test('material/index.vue：单个与批量删除入口都走 referenced 链路（§5.4）', () => {
  const vue = readRepo(MATERIAL_INDEX);
  const n = norm(vue);

  // 两个入口函数仍存在
  assert.match(
    n,
    /function\s+handleDelete\b|const\s+handleDelete\s*=/,
    '单个删除入口 handleDelete'
  );
  assert.match(
    n,
    /function\s+handleBatchDelete\b|const\s+handleBatchDelete\s*=/,
    '批量删除入口 handleBatchDelete'
  );

  // referenced 处理被抽成可复用逻辑（helper / 函数），两个入口都调用它
  const helper =
    /function\s+([A-Za-z_$][\w$]*Referenced[A-Za-z_$]*)\b|const\s+([A-Za-z_$][\w$]*Referenced[A-Za-z_$]*)\s*=/.exec(
      vue
    );
  assert.ok(
    helper,
    '应有一段处理 referenced 的可复用逻辑（名字含 Referenced）'
  );
  const helperName = helper![1] ?? helper![2];
  const calls = vue.match(new RegExp(`${helperName}\\s*\\(`, 'g')) ?? [];
  assert.ok(
    calls.length >= 2,
    `referenced 处理逻辑（${helperName}）应被单个与批量两个入口复用（当前调用 ${calls.length} 次）`
  );
});

test('material/index.vue：确认弹层是弹窗组件（不是 window.confirm）', () => {
  const vue = readRepo(MATERIAL_INDEX);
  const n = norm(vue);

  assert.doesNotMatch(n, /window\.confirm/, '不得用原生 confirm 承载关联提醒');
  // 复用 polyv-ui dialog / 既有弹层组件
  assert.match(
    n,
    /plv-dialog|pwc-dialog|<[A-Za-z-]*[Dd]ialog/,
    '关联提醒应使用页面既有弹层组件'
  );
});
