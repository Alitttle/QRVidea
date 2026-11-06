/**
 * Mexico mobile watch page inlines critical first-screen CSS via mobile-layout
 * so SSR markup does not flash unstyled before async CSS chunks load.
 *
 * Run: node --test --test-timeout=10000 tests/mobile-watch-critical-css-mexico.test.js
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

test('mobile watch layout imports critical first-screen CSS for SSR inline', () => {
  const layout = fs.readFileSync(mobileLayoutFile, 'utf8');
  assert.match(layout, /@use\s+"\.\/mobile-watch-critical"/);
});

test('mobile watch critical CSS hides swipe tips and covers poster on first paint', () => {
  const critical = fs.readFileSync(criticalCssFile, 'utf8');
  assert.match(
    critical,
    /\.p-mobile-video-layout__swiper__start[\s\S]*height:\s*0[\s\S]*overflow:\s*hidden/
  );
  assert.match(
    critical,
    /\.c-mobile-player-item__poster[\s\S]*object-fit:\s*cover/
  );
  assert.match(critical, /\.swiper-slide[\s\S]*height:\s*100%/);
});
