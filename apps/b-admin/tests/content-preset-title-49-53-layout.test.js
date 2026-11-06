/**
 * 办事指南 / 通用标题 预设：盒模型用 flex + padding，避免 height 与 padding 冲突导致底色裁字。
 * Run: node --test tests/content-preset-title-49-53-layout.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { titlePresets } from '../src/pages/custom-page/content-presets.ts';

test('title-49 办事指南：浅灰标签用 flex 撑高，无 height:20px 与内层固定字块高', () => {
  const preset = titlePresets.find((p) => p.id === 'title-49');
  assert.ok(preset, 'title-49 missing');
  const { html } = preset;
  assert.match(html, /display:\s*inline-flex/i);
  assert.match(html, /box-sizing:\s*border-box/i);
  assert.match(html, /min-height:\s*40px/);
  assert.ok(
    !/height:\s*20px/i.test(html),
    'should not pin 20px content box height'
  );
});

test('title-53 标题：主色块贴底 flex，无外层 overflow 裁切与 height:20px', () => {
  const preset = titlePresets.find((p) => p.id === 'title-53');
  assert.ok(preset, 'title-53 missing');
  const { html } = preset;
  assert.match(html, /display:\s*flex/i);
  assert.match(html, /align-items:\s*flex-end/i);
  assert.match(html, /border-radius:\s*0 var\(--cp-theme-radius-sm\)/);
  assert.ok(!/height:\s*20px/i.test(html), 'should not pin 20px chip height');
  const [outerRow] = html.split('<section class="title-content');
  assert.ok(
    !/overflow:\s*hidden/i.test(outerRow),
    'outer flex row should not use overflow:hidden (inner chip may use it for ellipsis)'
  );
});
