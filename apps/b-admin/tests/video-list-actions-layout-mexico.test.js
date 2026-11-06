/**
 * Video list action buttons should not use fixed narrow widths (breaks es locale).
 *
 * Run: node --test --test-timeout=10000 tests/video-list-actions-layout-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const videoListFile = path.join(
  rootDir,
  '../src/pages/secure-video/components/video-list.vue'
);

test('video list action buttons use flexible width for long locale labels', () => {
  const source = fs.readFileSync(videoListFile, 'utf8');
  assert.match(source, /min-width="340"/);
  assert.match(source, /white-space:\s*nowrap/);
  assert.doesNotMatch(source, /width="24px"/);
  assert.doesNotMatch(source, /width="48px"/);
  assert.doesNotMatch(source, /width="60px"/);
});
