/**
 * Requires Node.js 22+ for TypeScript import (strip types).
 * Run: node --experimental-strip-types --test tests/rich-text-canvas-preset-nav-styles.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  richTextCanvasStyles,
  presetNavGridUndoGjsFixedHeight
} from '../src/pages/custom-page/plugins/rich-text-editor.ts';

test('canvas styles reset nav-list img vertical margin for preset alignment', () => {
  assert.match(
    richTextCanvasStyles,
    /\.custom-page-preset-section \.nav-list img\s*\{[^}]*margin-top:\s*0 !important/s
  );
});

test('canvas styles use cp-preset-nav-stack on nav-list for vertical grid cells', () => {
  assert.match(
    richTextCanvasStyles,
    /> \.nav-list:not\(\.cp-preset-nav-stack\).*section:has\(\.link-img-box\)/s
  );
  assert.match(
    richTextCanvasStyles,
    /> \.nav-list\.cp-preset-nav-stack.*section:first-of-type:has\(\.link-img-box\)/s
  );
});

test('canvas styles match nav grid via cp-preset-nav-grid when inline grid is stripped in preview', () => {
  assert.match(
    richTextCanvasStyles,
    /\.custom-page-preset-section\.cp-preset-nav-grid\s*>\s*\.nav-list\.cp-preset-nav-stack/s
  );
});

test('canvas styles use cp-preset-nav-stack-card for full-width image + title under grid', () => {
  assert.match(
    richTextCanvasStyles,
    /\.cp-preset-nav-stack\.cp-preset-nav-stack-card\s*>\s*section:first-of-type:has\(\.link-img-box\)/s
  );
});

test('canvas styles align all cp-preset-nav-stack grid cells to start (icon + image cards)', () => {
  assert.match(
    richTextCanvasStyles,
    /> \.nav-list\.cp-preset-nav-stack\s*\{[^}]*align-self:\s*start !important/s
  );
});

test('canvas styles override preset inline min-height:0 on stack inner section in grid', () => {
  assert.match(
    richTextCanvasStyles,
    /> \.nav-list\.cp-preset-nav-stack:not\(\.cp-preset-nav-stack-card\)\s*>\s*section:first-of-type\s*\{[^}]*min-height:\s*min-content !important/s
  );
});

test('presetNavGridUndoGjsFixedHeight clears GJS fixed height on nav grids', () => {
  assert.match(
    presetNavGridUndoGjsFixedHeight,
    /\.custom-page-preset-section\.cp-preset-nav-grid\s*\{[^}]*height:\s*auto !important/s
  );
});
