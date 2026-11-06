/**
 * Run: node --experimental-strip-types --test --test-timeout=20000 tests/custom-page-column-runtime.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildColumnPaginationRuntimeScript } from '../src/pages/custom-page/plugins/column.ts';
import { buildLoadColumnVodPlayerSource } from '../src/pages/custom-page/plugins/column-vod-player.ts';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const columnPlugin = fs.readFileSync(
  path.join(rootDir, '../src/pages/custom-page/plugins/column.ts'),
  'utf8'
);

test('published column pagination script updates every .polyv-column-total node', () => {
  const script = buildColumnPaginationRuntimeScript();
  assert.match(script, /querySelectorAll\('\.polyv-column-total'\)/);
});

test('published column player uses VodPlayer and local video-no-cache, not Polyv', () => {
  const script = buildColumnPaginationRuntimeScript();
  assert.match(script, /function loadColumnVodPlayer/);
  assert.match(script, /new window\.VodPlayer/);
  assert.match(script, /apiDomain:/);
  assert.match(script, /\/vod\/video-no-cache\//);
  assert.match(script, /data-cp-vod-player/);
  assert.doesNotMatch(script, /player\.polyv\.net/);
  assert.doesNotMatch(script, /polyvVideoPlayer/);
});

test('column player source bakes the local script and api domain', () => {
  const source = buildLoadColumnVodPlayerSource(
    'http://127.0.0.1:10401/vod-player.min.js',
    'http://127.0.0.1:3015'
  );
  assert.match(source, /http:\/\/127\.0\.0\.1:10401\/vod-player\.min\.js/);
  assert.match(source, /http:\/\/127\.0\.0\.1:3015/);
  assert.match(source, /\/vod\/video-no-cache\//);
  assert.doesNotMatch(source, /player\.polyv\.net/);
});

test('column player prefers configured script, falls back to local 10401', () => {
  const helper = fs.readFileSync(
    path.join(rootDir, '../src/pages/custom-page/plugins/column-vod-player.ts'),
    'utf8'
  );
  assert.match(helper, /const configured = readPlayerScriptUrl\(\)/);
  assert.match(helper, /if \(configured\)/);
  assert.match(helper, /readRuntimeUrl\('playerScriptUrl'\)/);
  assert.match(helper, /readRuntimeUrl\('apiHost'\)/);
  assert.match(helper, /127\.0\.0\.1:10401\/vod-player\.min\.js/);
  assert.match(helper, /https\?:\\\/\\\/\(127\\\.0\\\.0\\\.1\|localhost\)/);
});

test('editor column script no longer embeds the Polyv mobile player', () => {
  assert.doesNotMatch(columnPlugin, /player\.polyv\.net/);
  assert.match(columnPlugin, /playerScriptUrl: getColumnPlayerScriptUrl\(\)/);
  assert.match(columnPlugin, /apiDomain: getColumnPlayerApiDomain\(\)/);
  assert.match(columnPlugin, /new w\.VodPlayer/);
  assert.match(columnPlugin, /\/vod\/video-no-cache\//);
});

test('editor video block uses VodPlayer and local video-no-cache, not Polyv', () => {
  const videoPlugin = fs.readFileSync(
    path.join(rootDir, '../src/pages/custom-page/plugins/video.ts'),
    'utf8'
  );
  assert.doesNotMatch(videoPlugin, /player\.polyv\.net/);
  assert.doesNotMatch(videoPlugin, /polyvVideoPlayer/);
  assert.match(videoPlugin, /playerScriptUrl: getColumnPlayerScriptUrl\(\)/);
  assert.match(videoPlugin, /apiDomain: getColumnPlayerApiDomain\(\)/);
  assert.match(videoPlugin, /new w\.VodPlayer/);
  assert.match(videoPlugin, /\/vod\/video-no-cache\//);
  assert.match(videoPlugin, /'max-width': '100%'/);
  assert.match(videoPlugin, /buildVideoInsertionStyle/);
  assert.match(videoPlugin, /data-cp-display-ratio/);
  assert.match(videoPlugin, /objectFit = 'contain'/);
});

test('newly inserted video is rendered after its video attributes are written', () => {
  const handler = fs.readFileSync(
    path.join(
      rootDir,
      '../src/pages/custom-page/plugins/material-select-handler.ts'
    ),
    'utf8'
  );
  assert.match(
    handler,
    /const videoComponent = resolveAddedComponent\(added\);[\s\S]*?videoComponent\?\.view\?\.render\?\.\(\);[\s\S]*?selectEditorComponent\(editor, videoComponent\)/
  );
  assert.match(handler, /buildVideoInsertionStyle\(m\.resolution\)/);
});
