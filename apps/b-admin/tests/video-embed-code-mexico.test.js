/**
 * Mexico website embed code uses Kingsway player script and watch domain.
 *
 * Run: node --test --test-timeout=10000 tests/video-embed-code-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const commonTs = fs.readFileSync(
  path.join(rootDir, '..', 'src/tools/common.ts'),
  'utf8'
);
const envDir = path.join(rootDir, '..', 'env');

test('embed helpers no longer hardcode polyv / plvideo hosts', () => {
  assert.doesNotMatch(commonTs, /player\.polyv\.net/);
  assert.doesNotMatch(commonTs, /go\.plvideo\.cn/);
  assert.match(commonTs, /getPlayerScriptUrl/);
  assert.match(commonTs, /getPlayerWatchHost/);
  assert.match(commonTs, /getPlayerApiDomain/);
  assert.match(commonTs, /apiDomain:/);
  assert.match(commonTs, /disableDataReport:\s*true/);
  assert.match(commonTs, /new VodPlayer/);
  assert.doesNotMatch(commonTs, /front\/video\/preview/);
  assert.match(commonTs, /getEmbedLink/);
  assert.match(commonTs, /toProtocolRelativeUrl\(getEmbedLink\(vid\)\)/);
  assert.match(commonTs, /embed=1/);
});

test('test.html uses Kingsway /videos/ iframe watch URL', () => {
  const testHtml = fs.readFileSync(
    path.join(rootDir, '..', 'test/test.html'),
    'utf8'
  );
  assert.match(
    testHtml,
    /src="\/\/test-m\.kingswayvideo\.com\/videos\/k1aa93ba48c1a0555d5dc2b9f625bdf9_k"/
  );
  assert.doesNotMatch(testHtml, /front\/video\/preview/);
  assert.match(
    testHtml,
    /apiDomain:\s*'https:\/\/test-mexico\.kingswayvideo\.com'/
  );
});

test('mexico env files define Kingsway VodPlayer script URL', () => {
  for (const file of [
    '.env.dev',
    '.env.pre',
    '.env.prod',
    '.env.local.example'
  ]) {
    const content = fs.readFileSync(path.join(envDir, file), 'utf8');
    assert.match(
      content,
      /VITE_PLAYER_SCRIPT_URL\s*=\s*https:\/\/.*kingswayvideo\.com\/cuplayer-vod-player/,
      `${file} should set VITE_PLAYER_SCRIPT_URL`
    );
  }
});

test('.env.dev uses test-m Kingsway watch host for embed iframe', () => {
  const content = fs.readFileSync(path.join(envDir, '.env.dev'), 'utf8');
  assert.match(
    content,
    /VITE_PLAYER_WATCH_DOMAIN\s*=\s*test-m\.kingswayvideo\.com/
  );
});
