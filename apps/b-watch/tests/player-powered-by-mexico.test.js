/**
 * Mexico watch page: mobile player footer brand should be QRVidea, not Kingsway.
 *
 * Run: node --test --test-timeout=10000 tests/player-powered-by-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const mobileControlFile = fileURLToPath(new URL(
  '../../../services/player/packages/vod/src/control/control-bar.svelte', import.meta.url
));

test('mobile player powered-by uses QRVidea brand for Mexico', () => {
  const src = fs.readFileSync(mobileControlFile, 'utf8');
  assert.match(src, /QRVidea/);
  assert.doesNotMatch(src, /KingswayLogo/);
  assert.doesNotMatch(src, /cn\.kingswayvideo\.com/);
  assert.doesNotMatch(src, /cuplayer\.com/);
  assert.match(src, /href="\/"/);
  // 可由 options.showPoweredBy=false 关闭（私有化）
  assert.match(src, /showPoweredBy/);
});

test('private watch page disables player powered-by', () => {
  const usePlayerFile = path.join(
    process.cwd(),
    'components/video/video-player/use-player.ts',
  );
  const columnPlayerFile = path.join(
    process.cwd(),
    'composables/useColumnVodPlayer.ts',
  );
  const usePlayer = fs.readFileSync(usePlayerFile, 'utf8');
  const columnPlayer = fs.readFileSync(columnPlayerFile, 'utf8');
  assert.match(
    usePlayer,
    /showPoweredBy:\s*getProjectEnv\('NUXT_ENV_NAME'\) !== 'private'/,
  );
  assert.match(
    columnPlayer,
    /showPoweredBy:\s*getProjectEnv\('NUXT_ENV_NAME'\) !== 'private'/,
  );
});
