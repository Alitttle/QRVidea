/**
 * Requires Node.js 22+ for TypeScript import (strip types).
 * Run: node --experimental-strip-types --test tests/canvas-body-background.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CANVAS_BODY_BG_BLUR_VAR,
  CANVAS_BODY_BG_IMAGE_VAR,
  clampCanvasBodyBgBlur,
  formatCanvasBodyBgImageVar,
  parseCanvasBodyBackgroundFromCss
} from '../src/pages/custom-page/tools/canvas-body-background.ts';

test('formatCanvasBodyBgImageVar escapes quotes in URL', () => {
  assert.equal(
    formatCanvasBodyBgImageVar('https://example.com/a"b.png'),
    'url("https://example.com/a\\"b.png")'
  );
  assert.equal(formatCanvasBodyBgImageVar(''), 'none');
});

test('clampCanvasBodyBgBlur bounds 0-30', () => {
  assert.equal(clampCanvasBodyBgBlur(-5), 0);
  assert.equal(clampCanvasBodyBgBlur(8.6), 9);
  assert.equal(clampCanvasBodyBgBlur(99), 30);
  assert.equal(clampCanvasBodyBgBlur(Number.NaN), 0);
});

test('parseCanvasBodyBackgroundFromCss reads CSS variables', () => {
  const css = `body { color: red; ${CANVAS_BODY_BG_IMAGE_VAR}: url("https://cdn.test/bg.png"); ${CANVAS_BODY_BG_BLUR_VAR}: 12; }`;
  assert.deepEqual(parseCanvasBodyBackgroundFromCss(css), {
    imageUrl: 'https://cdn.test/bg.png',
    blur: 12
  });
});

test('parseCanvasBodyBackgroundFromCss falls back to legacy background-image', () => {
  const css =
    "body { background-image: url('https://legacy.test/old.jpg'); padding: 0; }";
  assert.deepEqual(parseCanvasBodyBackgroundFromCss(css), {
    imageUrl: 'https://legacy.test/old.jpg',
    blur: 0
  });
});

test('parseCanvasBodyBackgroundFromCss returns empty when no body rule', () => {
  assert.deepEqual(parseCanvasBodyBackgroundFromCss('.foo { color: red; }'), {
    imageUrl: '',
    blur: 0
  });
});
