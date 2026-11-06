/**
 * Mexico watch front should use the same favicon as cuplayer-admin.
 *
 * Run: node --test --test-timeout=10000 tests/favicon-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();
const adminFavicon = path.join(
  root,
  '../cuplayer-admin/public/favicon.ico'
);
const watchFavicon = path.join(root, 'public/favicon.ico');
const videoPageFile = path.join(root, 'views/video-page/index.vue');
const brandStoreFile = path.join(root, 'stores/use-brand-store.ts');
const nuxtConfigFile = path.join(root, 'nuxt.config.ts');

test('watch front ships cuplayer-admin favicon asset', () => {
  assert.ok(fs.existsSync(adminFavicon));
  assert.ok(fs.existsSync(watchFavicon));
  const adminStat = fs.statSync(adminFavicon);
  const watchStat = fs.statSync(watchFavicon);
  assert.equal(watchStat.size, adminStat.size);
});

test('watch page and defaults point to /favicon.ico', () => {
  const videoPage = fs.readFileSync(videoPageFile, 'utf8');
  const brandStore = fs.readFileSync(brandStoreFile, 'utf8');
  const nuxtConfig = fs.readFileSync(nuxtConfigFile, 'utf8');

  assert.match(videoPage, /icoUrl:\s*"\/favicon\.ico"/);
  assert.doesNotMatch(videoPage, /data\.value\?\.favicon/);
  assert.match(brandStore, /favicon:\s*"\/favicon\.ico"/);
  assert.match(nuxtConfig, /href:\s*"\/favicon\.ico"/);
});
