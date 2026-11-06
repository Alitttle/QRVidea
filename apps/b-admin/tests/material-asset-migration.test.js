/**
 * Run: node --test --test-timeout=10000 tests/material-asset-migration.test.js
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  buildSourceDownloadUrls,
  collectMaterialAssetEntries,
  objectKeyFromMaterialUrl
} from '../scripts/lib/material-asset-migration.mjs';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(rootDir, '..');

test('objectKeyFromMaterialUrl strips query and host', () => {
  assert.equal(
    objectKeyFromMaterialUrl(
      'https://static.kingswayvideo.com/system/uploadmaterial/20260414/rename12.png?x-oss-process=image/format,webp'
    ),
    'system/uploadmaterial/20260414/rename12.png'
  );
});

test('buildSourceDownloadUrls prefers cuplayer hosts', () => {
  const urls = buildSourceDownloadUrls(
    'system/uploadmaterial/20260414/rename12.png',
    'https://static.kingswayvideo.com/system/uploadmaterial/20260414/rename12.png?x-oss-process=image/format,webp'
  );
  assert.ok(urls.length >= 2);
  assert.match(urls[0], /^https:\/\/material\.cuplayer\.net\//);
  assert.ok(
    urls.some((url) => url.includes('x-oss-process=image/format,webp'))
  );
});

test('collectMaterialAssetEntries finds preset assets including rename12.png', () => {
  const entries = collectMaterialAssetEntries(projectRoot);
  assert.ok(entries.size >= 80);
  assert.ok(entries.has('system/uploadmaterial/20260414/rename12.png'));
  assert.ok(entries.has('system/uploadmaterial/20260429/pdf.min.js'));
});
