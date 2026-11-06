/**
 * 启用多页面（添加底部导航）时，必须按 data-pages 把所有页面的 page-container 都建出来；
 * 只建首页会导致切换到其他 Tab 时找不到容器，预设全部回退到首页。
 *
 * 这里通过读取 editor.vue 源码，对 handleAddBottomNav 关键片段做防退化校验：
 * - 仍创建首页 page-container（display: block）并迁入原有内容
 * - 必须有一个针对 pageIds[1..] 的循环，再添加 display: none 的空 page-container
 *
 * Run: node --test tests/handle-add-bottom-nav-page-containers.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const editorPath = path.resolve(
  process.cwd(),
  'src/pages/custom-page/editor.vue'
);

test('handleAddBottomNav 仍然建首页 page-container 并搬入原有内容', () => {
  const source = fs.readFileSync(editorPath, 'utf8');
  assert.match(
    source,
    /data-page-id="\$\{homePageId\}"[^`]*display:\s*block/,
    '首页 page-container 必须以 display: block 创建'
  );
  assert.match(
    source,
    /homeComponents\.forEach\([^)]*\)\s*=>\s*\{\s*container\.components\(\)\.add\(comp\)/,
    '原有组件必须被搬到首页容器内'
  );
});

test('handleAddBottomNav 按 data-pages 给非首页补齐空 page-container（display: none）', () => {
  const source = fs.readFileSync(editorPath, 'utf8');

  assert.match(
    source,
    /for\s*\(\s*let\s+i\s*=\s*1\s*;\s*i\s*<\s*pageIds\.length\s*;\s*i\+\+\s*\)/,
    '需要存在 `for (let i = 1; i < pageIds.length; i++)` 这样的非首页补齐循环'
  );

  assert.match(
    source,
    /const\s+otherPageId\s*=\s*pageIds\[i\]/,
    '循环中必须以 pageIds[i] 作为非首页的 page-id'
  );

  assert.match(
    source,
    /data-page-id="\$\{otherPageId\}"[^`]*display:\s*none/,
    '非首页 page-container 必须以 display: none 创建（否则与多页面切换语义冲突）'
  );

  assert.match(
    source,
    /wrapper\.components\(\)\.add\(\s*otherPageHtml\s*\)/,
    '非首页 page-container 必须挂在 wrapper 下，与首页同级，便于 switchToPage 切换'
  );
});

test('handleAddBottomNav 在补齐 page-container 之后再追加 bottom-nav', () => {
  const source = fs.readFileSync(editorPath, 'utf8');

  const navAddIdx = source.indexOf('wrapper.components().add(preset.html)');
  const otherLoopIdx = source.search(
    /for\s*\(\s*let\s+i\s*=\s*1\s*;\s*i\s*<\s*pageIds\.length\s*;\s*i\+\+\s*\)/
  );
  assert.ok(
    navAddIdx > -1,
    'bottom-nav 仍通过 wrapper.components().add(preset.html) 添加'
  );
  assert.ok(otherLoopIdx > -1, '非首页 page-container 补齐循环必须存在');
  assert.ok(
    otherLoopIdx < navAddIdx,
    'page-container 必须在 bottom-nav 之前添加，保证 DOM 顺序：所有页面 → 底部导航'
  );
});
