/**
 * Poster phase must show play button even when thumbnailUrl is empty.
 * Otherwise is-poster-phase keeps the player visibility:hidden forever.
 *
 * Run: node --test --test-timeout=10000 tests/player-poster-play-button.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const pcPlayerFile = path.join(
  process.cwd(),
  'components/video/video-player/pc-player.vue',
);
const mobilePlayerItemFile = path.join(
  process.cwd(),
  'components/video/video-player/mobile-item/mobile-player-item.vue',
);

function assertPlayBtnWithoutPosterGate(source, label) {
  const playBtnBlock = source.match(
    /<!--[\s\S]*?-->\s*<button[\s\S]*?c-(?:pc-player|mobile-player-item)__play-btn[\s\S]*?<\/button>/,
  );
  assert.ok(playBtnBlock, `${label}: play button block should exist`);
  assert.match(
    playBtnBlock[0],
    /v-if="posterVisible"/,
    `${label}: play button should depend only on posterVisible`,
  );
  assert.doesNotMatch(
    playBtnBlock[0],
    /v-if="posterVisible\s*&&\s*posterUrl"/,
    `${label}: play button must not require posterUrl`,
  );
}

test('pc player shows play button without posterUrl', () => {
  const source = fs.readFileSync(pcPlayerFile, 'utf8');
  assertPlayBtnWithoutPosterGate(source, 'pc-player');
  assert.match(source, /v-if="posterVisible && posterUrl"/);
});

test('mobile player item shows play button without posterUrl', () => {
  const source = fs.readFileSync(mobilePlayerItemFile, 'utf8');
  assertPlayBtnWithoutPosterGate(source, 'mobile-player-item');
  assert.match(source, /v-if="posterVisible && posterUrl"/);
});
