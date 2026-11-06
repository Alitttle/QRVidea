/**
 * 画布容器与空白引导层必须共用同一个定位栈边界，
 * 且滚轮转发要交给真实可滚容器（登录态整页不滚）。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const vue = fs.readFileSync(
  path.resolve(process.cwd(), 'src/pages/custom-page/editor.vue'),
  'utf8'
);
const scss = fs.readFileSync(
  path.resolve(process.cwd(), 'src/pages/custom-page/editor.scss'),
  'utf8'
);

test('blank-canvas overlay shares the canvas container stack', () => {
  const template = vue.slice(0, vue.indexOf('<script'));
  const stack = template.indexOf('<div class="editor-canvas-stack">');
  const container = template.indexOf('ref="editorContainer"');
  const overlay = template.indexOf('class="editor-empty-canvas"');
  assert.ok(stack > -1, 'stack wrapper missing');
  assert.ok(
    stack < container && container < overlay,
    'container and overlay must sit inside the stack'
  );
  assert.match(scss, /\.editor-canvas-stack \{[\s\S]*?position: relative/);
});

test('overlay no longer uses magic insets to fake alignment', () => {
  const magic = [
    'inset: 112px 22px 22px',
    'inset: 122px 10px 10px',
    'inset: 116px 8px 8px',
    'inset: 126px 24px 24px',
    'inset: 132px 10px 10px',
    'inset: 168px 28px 36px',
    'inset: 150px 14px 24px',
    'inset: 138px 10px 16px',
    'inset: 150px 24px 28px',
    'inset: 138px 10px 18px'
  ];
  for (const value of magic) {
    assert.ok(!scss.includes(value), 'stale overlay inset came back: ' + value);
  }
  // 空白层根节点现在与容器同边界
  assert.ok(
    scss.split('inset: 0;').length > 8,
    'overlay should align with inset: 0'
  );
});

test('wheel forwarding stays cheap and uses the compositor path', () => {
  const block = vue.slice(
    vue.indexOf('function bindCanvasWheelForwarding'),
    vue.indexOf('function revokeGuestLocalPreview')
  );
  assert.ok(block.length > 0, 'wheel forwarding block missing');
  // 转发目标是外层真实滚动容器
  assert.match(vue, /function resolveEditorScroller\(/);
  assert.match(vue, /const scroller = getEditorScroller\(\)/);
  // 热路径里不查计算样式、不逐层遍历（会强制样式/布局计算，手感就变钝）
  assert.doesNotMatch(block, /getComputedStyle/);
  // 页面优先：外层可滚容器必须在画布之前判定，否则首个滚轮会被画布残余滚动吃掉
  const handlerBlock = vue.slice(
    vue.indexOf('const handler = (event: WheelEvent)'),
    vue.indexOf('doc.addEventListener')
  );
  const outerFirst = handlerBlock.indexOf('getEditorScroller()');
  const innerNext = handlerBlock.indexOf('iframeHasScrollRoom(');
  assert.ok(outerFirst > -1, 'handler must resolve the outer scroller');
  assert.ok(
    innerNext === -1 || outerFirst < innerNext,
    'page must scroll before the canvas takes the wheel'
  );
  // 用 scrollBy 走浏览器平滑滚动，而不是直接改 scrollTop
  assert.match(vue, /\.scrollBy\(\{ top: deltaY/);
  assert.doesNotMatch(vue, /scrollTop \+= deltaY/);
  // 外层滚不动时不吞事件，并把缓存作废
  assert.match(block, /cachedEditorScroller = undefined;/);
  // 尺寸变化要作废缓存
  assert.match(vue, /invalidateEditorScrollerCache\(\)/);
});
