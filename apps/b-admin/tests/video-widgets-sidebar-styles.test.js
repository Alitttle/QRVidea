/**
 * Sidebar Video Widget preview styles stay aligned with canvas VIDEO_WIDGET_CSS.
 * Run: node --test --test-timeout=15000 tests/video-widgets-sidebar-styles.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const scss = readFileSync(
  join(__dirname, '../src/pages/custom-page/editor.scss'),
  'utf8'
);

test(
  'editor.scss preview-canvas includes Video Widget layout rules',
  { timeout: 15000 },
  () => {
    assert.match(scss, /&__preview-canvas/);
    assert.match(scss, /Video Widget：侧栏预览/);
    assert.match(scss, /\.cp-vw--stories/);
    assert.match(scss, /\.cp-vw--carousel/);
    assert.match(scss, /\.cp-vw--grid/);
    assert.match(scss, /\.cp-vw--float/);
    assert.match(scss, /position:\s*relative\s*!important/);
    assert.match(scss, /aspect-ratio:\s*3\s*\/\s*4/);
    assert.match(scss, /width:\s*300px/);
    assert.match(scss, /height:\s*500px/);
    assert.match(scss, /\.cp-vw--carousel \.cp-vw__clip::after/);
    assert.match(scss, /\.cp-vw--grid \.cp-vw__clip::after/);
    assert.match(scss, /侧栏预览：不展示横滑箭头/);
    assert.match(scss, /\.cp-vw__scroll-btn/);
  }
);
