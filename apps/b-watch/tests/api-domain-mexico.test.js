/**
 * Mexico API domains for prod/pre deploy configs.
 *
 * Run: node --test --test-timeout=10000 tests/api-domain-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const cicdFile = path.join(rootDir, '..', 'cicd.yaml');
const pm2File = path.join(rootDir, '..', 'pm2.json');

test('kingsway-front cicd pre/prod use qrveo API domains', () => {
  const cicd = fs.readFileSync(cicdFile, 'utf8');
  assert.match(cicd, /pre-api\.qrveo\.com/);
  assert.match(cicd, /https:\/\/api\.qrveo\.com/);
  assert.doesNotMatch(cicd, /pre-api\.kingswayvideo\.com/);
  assert.doesNotMatch(cicd, /https:\/\/api\.kingswayvideo\.com/);
});

test('kingsway-front pm2 prod/uat use qrveo API domains', () => {
  const pm2 = JSON.parse(fs.readFileSync(pm2File, 'utf8'));
  assert.equal(pm2.env_prod.NUXT_CLIENT_API_DOMAIN, 'https://api.qrveo.com');
  assert.equal(pm2.env_prod.NUXT_PUBLIC_API_BASE_URL, 'https://api.qrveo.com');
  assert.equal(pm2.env_prod.NUXT_SERVICE_API_DOMAIN, 'https://api.qrveo.com');
  assert.equal(pm2.env_uat.NUXT_CLIENT_API_DOMAIN, 'https://pre-api.qrveo.com');
  assert.equal(pm2.env_uat.NUXT_PUBLIC_API_BASE_URL, 'https://pre-api.qrveo.com');
  assert.equal(pm2.env_uat.NUXT_SERVICE_API_DOMAIN, 'https://pre-api.qrveo.com');
});

test('wrangler QRVidea deploys use Mexico material CDN', () => {
  const wrangler = fs.readFileSync(path.join(rootDir, '..', 'wrangler.toml'), 'utf8');
  const wranglerProd = fs.readFileSync(
    path.join(rootDir, '..', 'wrangler.prod.toml'),
    'utf8',
  );
  assert.match(wrangler, /NUXT_PUBLIC_MATERIAL_CDN_BASE = "https:\/\/static\.kingswayvideo\.com"/);
  assert.match(
    wranglerProd,
    /NUXT_PUBLIC_MATERIAL_CDN_BASE = "https:\/\/static\.kingswayvideo\.com"/,
  );
});

test('player hooks resolve apiDomain from NUXT_CLIENT_API_DOMAIN only', () => {
  const files = [
    path.join(rootDir, '..', 'composables', 'useColumnVodPlayer.ts'),
    path.join(rootDir, '..', 'components', 'video', 'video-player', 'use-player.ts'),
    path.join(
      rootDir,
      '..',
      'components',
      'video',
      'video-player',
      'mobile-item',
      'use-mobile-player-item.ts',
    ),
  ];

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.match(content, /getProjectEnv\(["']NUXT_CLIENT_API_DOMAIN["']\)/);
    assert.doesNotMatch(content, /window\.location\.origin/);
    assert.match(content, /disableDataReport:\s*true/);
  }
});
