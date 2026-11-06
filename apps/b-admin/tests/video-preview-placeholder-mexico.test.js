/**
 * Phone-shell preview: keep shell, fill screen with watch iframe.
 *
 * Run: node --test --test-timeout=10000 tests/video-preview-placeholder-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const placeholderVue = fs.readFileSync(
  path.join(
    rootDir,
    '..',
    'src/pages/secure-video/components/video-preview-placeholder.vue'
  ),
  'utf8'
);

test('preview dialog registers the placeholder component', () => {
  const dialog = fs.readFileSync(
    path.join(rootDir, '..', 'src/pages/secure-video/video-preview/indev.vue'),
    'utf8'
  );
  assert.match(
    dialog,
    /import VideoPreviewPlaceholder from '\.\.\/components\/video-preview-placeholder\.vue'/
  );
});

test('placeholder keeps phone shell and fills screen with preview player', () => {
  assert.match(placeholderVue, /preview-phone-bg\.png/);
  assert.match(placeholderVue, /class="appbox"/);
  assert.match(placeholderVue, /class="appv"/);
  assert.match(placeholderVue, /class="video-preview-player-slot"/);
  assert.match(placeholderVue, /getViewLink\(props\.videoId\)/);
  assert.doesNotMatch(placeholderVue, /video-message-box/);
});
