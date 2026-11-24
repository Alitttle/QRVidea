/**
 * Mexico watch front should use the same favicon as cuplayer-admin.
 *
 * Run: node --test --test-timeout=10000 tests/favicon-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const adminFavicon = path.join(
  root,
  '../b-admin/public/images/qrvidea.svg'
);
const watchFavicon = path.join(root, 'public/qrvidea.svg');
const videoPageFile = path.join(root, 'views/video-page/index.vue');
const brandStoreFile = path.join(root, 'stores/use-brand-store.ts');
const nuxtConfigFile = path.join(root, 'nuxt.config.ts');

test('watch front ships cuplayer-admin favicon asset', () => {
  assert.ok(fs.existsSync(adminFavicon));
  assert.ok(fs.existsSync(watchFavicon));
  const admin = fs.readFileSync(adminFavicon);
  const watch = fs.readFileSync(watchFavicon);
  assert.deepEqual(watch, admin);
  assert.ok(watch.toString().includes('<title>QRVidea</title>'));
});

test('watch defaults respect the mount and preserve customer favicons', () => {
  const videoPage = fs.readFileSync(videoPageFile, 'utf8');
  const brandStore = fs.readFileSync(brandStoreFile, 'utf8');
  const nuxtConfig = fs.readFileSync(nuxtConfigFile, 'utf8');

  assert.match(videoPage, /data\.value\?\.favicon/);
  assert.match(videoPage, /withWatchBase\("\/qrvidea\.svg#mark", runtimeConfig\.app\.baseURL\)/);
  assert.match(brandStore, /favicon: withWatchBase\("\/qrvidea\.svg#mark", useRuntimeConfig\(\)\.app\.baseURL\)/);
  assert.match(nuxtConfig, /href:\s*"\/qrvidea\.svg#mark"/);
  const headPlugin = fs.readFileSync(path.join(root, 'plugins/head.ts'), 'utf8');
  assert.match(headPlugin, /withWatchBase\("\/qrvidea\.svg#mark", runtimeConfig\.app\.baseURL\)/);
});
