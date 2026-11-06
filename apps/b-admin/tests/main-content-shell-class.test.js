/**
 * MainContainer 根节点不得再使用与 layout/main-view.vue 相同的类名 app-container，
 * 否则 document.querySelector('.app-container') 会命中外层布局，Chrome MCP 等脚本测到的 padding 永远为 0。
 *
 * Run: node --test tests/main-content-shell-class.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();
const file = 'src/layout/components/main-content-index.vue';

test('MainContainer 根节点使用 main-content-shell，避免与 main-view 的 app-container 冲突', () => {
  const source = fs.readFileSync(path.resolve(root, file), 'utf8');
  assert.match(
    source,
    /class="main-content-shell"/,
    `${file} 根节点应为 main-content-shell`
  );
  assert.ok(
    !source.includes('<div class="app-container">'),
    `${file} 不得再使用根级 <div class="app-container">（与 main-view 冲突）`
  );
});
