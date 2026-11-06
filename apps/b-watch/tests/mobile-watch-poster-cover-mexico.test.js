/**
 * Mexico mobile watch page posters should cover the viewport like video.
 *
 * Run: node --test --test-timeout=10000 tests/mobile-watch-poster-cover-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const mobileLayoutFile = path.join(
  process.cwd(),
  'views/video-page/mobile-layout.vue'
);
const criticalCssFile = path.join(
  process.cwd(),
  'views/video-page/mobile-watch-critical.scss'
);
const mobilePlayerItemFile = path.join(
  process.cwd(),
  'components/video/video-player/mobile-item/mobile-player-item.vue'
);
const mobilePlayerItemHookFile = path.join(
  process.cwd(),
  'components/video/video-player/mobile-item/use-mobile-player-item.ts'
);
const playIconFile = path.join(process.cwd(), 'assets/icons/play-icon.svg');

test('mobile watch layout uses cover fit for player posters', () => {
  const layout = fs.readFileSync(mobileLayoutFile, 'utf8');
  const critical = fs.readFileSync(criticalCssFile, 'utf8');
  assert.match(layout, /data-layout="vertical"[\s\S]*object-fit:\s*cover/);
  assert.match(critical, /\.c-mobile-player-item__poster[\s\S]*object-fit:\s*cover/);
  assert.doesNotMatch(layout, /background-size:\s*cover/);
});

test('landscape mobile watch video uses contain fit without negative crop', () => {
  const layout = fs.readFileSync(mobileLayoutFile, 'utf8');
  const critical = fs.readFileSync(criticalCssFile, 'utf8');
  const item = fs.readFileSync(mobilePlayerItemFile, 'utf8');
  assert.match(layout, /data-layout="horizontal"[\s\S]*object-fit:\s*contain/);
  assert.doesNotMatch(layout, /\$margin-top:\s*-20%/);
  assert.match(layout, /position:\s*fixed/);
  assert.match(critical, /\.c-mobile-player-item\.is-landscape[\s\S]*object-fit:\s*contain/);
  assert.match(item, /is-landscape[\s\S]*object-fit:\s*contain/);
  const hook = fs.readFileSync(mobilePlayerItemHookFile, 'utf8');
  assert.match(hook, /isLandscapeVideo/);
  assert.match(hook, /webkitendfullscreen/);
});

test('mobile player item SSR poster and deep player poster use cover fit', () => {
  const item = fs.readFileSync(mobilePlayerItemFile, 'utf8');
  assert.match(item, /c-mobile-player-item__poster[\s\S]*object-fit:\s*cover/);
  assert.match(item, /:deep\(\.kplayer-poster\)[\s\S]*object-fit:\s*cover/);
});

test('mobile player item SSR renders play button overlay with extracted icon', () => {
  const item = fs.readFileSync(mobilePlayerItemFile, 'utf8');
  assert.match(item, /c-mobile-player-item__play-btn/);
  assert.match(item, /play-icon\.svg/);
  assert.match(item, /handlePlayClick/);
  assert.ok(fs.existsSync(playIconFile), 'play-icon.svg should exist');
});

test('mobile player keeps SSR poster until user clicks play', () => {
  const item = fs.readFileSync(mobilePlayerItemHookFile, 'utf8');
  assert.match(item, /handlePlayClick/);
  assert.match(item, /posterVisible\.value = false/);
  assert.match(item, /showPlayLoading/);
  assert.equal((item.match(/resolve\(vodPlayer\)/g) || []).length, 2);
  assert.match(item, /needsPasswordInput\(\)[\s\S]*resolve\(vodPlayer\)/);
  assert.match(item, /loadedmetadata[\s\S]*resolve\(vodPlayer\)/);
  assert.doesNotMatch(item, /hidePosterWhenVideoReady/);
  assert.doesNotMatch(item, /HAVE_CURRENT_DATA/);
  assert.doesNotMatch(item, /loadeddata/);
  assert.doesNotMatch(item, /canplay/);
});

test('mobile watch critical css includes play button loading spinner', () => {
  const critical = fs.readFileSync(criticalCssFile, 'utf8');
  const item = fs.readFileSync(mobilePlayerItemFile, 'utf8');
  assert.match(critical, /\.c-mobile-player-item__play-btn\.is-loading[\s\S]*&::after/);
  assert.match(critical, /c-mobile-player-spin/);
  assert.doesNotMatch(item, /c-mobile-player-item__play-spinner/);
});

test('mobile player does not auto-play on active slide; play only via click', () => {
  const item = fs.readFileSync(mobilePlayerItemHookFile, 'utf8');
  assert.match(item, /checkActivePause/);
  assert.doesNotMatch(item, /if \(props\.isActive\)[\s\S]*toPlay\(\)/);
});

test('mobile player pre-initializes only adjacent slides for first-screen performance', () => {
  const item = fs.readFileSync(mobilePlayerItemHookFile, 'utf8');
  assert.match(item, /const initCount = 1/);
});

test('mobile player disables playback data reporting on watch page', () => {
  const item = fs.readFileSync(mobilePlayerItemHookFile, 'utf8');
  assert.match(item, /disableDataReport:\s*true/);
});
