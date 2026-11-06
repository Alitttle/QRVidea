/**
 * Mexico mobile watch page should not show top-left home/back icon.
 *
 * Run: node --test --test-timeout=10000 tests/mobile-watch-back-icon-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const mobileLayoutFile = path.join(
  process.cwd(),
  'views/video-page/mobile-layout.vue'
);

test('mobile watch layout omits top-left back/home icon for Mexico', () => {
  const src = fs.readFileSync(mobileLayoutFile, 'utf8');
  assert.doesNotMatch(src, /p-mobile-video-layout__back/);
  assert.doesNotMatch(src, /KvIconHome/);
  assert.doesNotMatch(src, /KvIconArrowLeft/);
});
