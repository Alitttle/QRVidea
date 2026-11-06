/**
 * Video edit preview embeds Kingsway watch page via iframe (.../videos/{vid}_q).
 *
 * Run: node --test --test-timeout=10000 tests/video-preview-player-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const playerVue = fs.readFileSync(
  path.join(
    rootDir,
    '..',
    'src/pages/secure-video/components/video-preview-player.vue'
  ),
  'utf8'
);
const commonTs = fs.readFileSync(
  path.join(rootDir, '..', 'src/tools/common.ts'),
  'utf8'
);

test('video-preview-player uses watch-page iframe via getViewLink', () => {
  assert.match(playerVue, /<iframe/);
  assert.match(playerVue, /getViewLink/);
  assert.match(playerVue, /iframeSrc/);
  // getVideoId 已追加 _{首字母}，组件不应再硬拼 _q
  assert.doesNotMatch(playerVue, /\$\{base\}_q|`\$\{base\}_q`/);
  assert.doesNotMatch(playerVue, /window\.VodPlayer/);
  assert.doesNotMatch(playerVue, /window\.polyvPlayer/);
  assert.doesNotMatch(playerVue, /player\.polyv\.net\/resp\/vod-player/);
  assert.match(commonTs, /\/videos\/\$\{getVideoId\(videoId\)\}/);
  assert.match(commonTs, /return `\$\{videoId\}_\$\{firstChar\}`/);
  assert.match(playerVue, /preview/);
  assert.match(playerVue, /embed/);
});

test('phone preview does not clip-path the watch iframe (keeps clicks)', () => {
  const placeholder = fs.readFileSync(
    path.join(
      rootDir,
      '..',
      'src/pages/secure-video/components/video-preview-placeholder.vue'
    ),
    'utf8'
  );
  assert.doesNotMatch(placeholder, /clip-path\s*:/);
  assert.match(placeholder, /pointer-events:\s*auto/);
});
