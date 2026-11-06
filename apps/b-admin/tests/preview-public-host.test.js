import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(
  join(root, 'scripts/preview-dist.mjs'),
  'utf8'
);

test('local preview binds on the LAN and injects reachable public endpoints', () => {
  assert.match(source, /from 'node:os'/);
  assert.match(source, /networkInterfaces\(\)/);
  assert.match(source, /VOD_PREVIEW_PUBLIC_HOST/);
  assert.match(source, /VOD_PREVIEW_BIND_HOST \|\| '0\.0\.0\.0'/);
  assert.match(
    source,
    /watchDomain: `http:\/\/\$\{publicHost\}:30112`/
  );
  assert.match(
    source,
    /playerScriptUrl: `http:\/\/\$\{publicHost\}:30088\/vod-player\.min\.js`/
  );
  assert.doesNotMatch(source, /watchDomain: 'http:\/\/127\.0\.0\.1:30112'/);
});
