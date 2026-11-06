/**
 * 断言公开分类接口在管理端 API 与发布页运行时中携带 polyvUserId（与 /user/get-user 的 userId 一致）。
 * Run: node --test tests/category-polyv-user-id.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

const repoRoot = path.join(import.meta.dirname, '..');
const apiFile = path.join(repoRoot, 'src/apis/user-video-category.ts');
const categoryPlugin = path.join(
  repoRoot,
  'src/pages/custom-page/plugins/category.ts'
);

test('getUserVideoCategoryTreeApi 请求携带 polyvUserId query', () => {
  const src = fs.readFileSync(apiFile, 'utf8');
  assert.match(src, /polyvUserId:\s*string/);
  assert.match(src, /['"]\/user-video-category\/tree['"]/);
  assert.ok(
    src.includes('query') && src.includes('polyvUserId'),
    'tree 请求应组装含 polyvUserId 的 query'
  );
});

test('getUserCategoryItemsDetailedApi 请求携带 polyvUserId query', () => {
  const src = fs.readFileSync(apiFile, 'utf8');
  assert.match(src, /items\/detailed/);
  assert.ok(
    src.includes('polyvUserId') && src.includes('resolvePolyvUserId'),
    'detailed 接口应解析并传入 polyvUserId'
  );
});

test('发布页分类运行时脚本含 POLYV_USER_ID 与 tree/detailed URL 参数', () => {
  const src = fs.readFileSync(categoryPlugin, 'utf8');
  assert.match(src, /var POLYV_USER_ID/);
  assert.match(src, /\/user-video-category\/tree\?' \+ q/);
  assert.match(src, /items\/detailed\?polyvUserId=/);
});
