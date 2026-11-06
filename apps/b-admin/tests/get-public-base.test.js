/**
 * Run: timeout 45s node --test tests/get-public-base.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { getPublicBase, OS_DIRNAME } from '../scripts/get-public-base.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

test('osDirname stays separate from kingsway-admin root', () => {
  assert.equal(OS_DIRNAME, 'cuplayer-admin');
  assert.notEqual(OS_DIRNAME, '/');
});

test('build:pre:pages skips .env.local via helper script', () => {
  assert.match(
    pkg.scripts['build:pre:pages'],
    /build-without-local-env\.mjs pre pages/
  );
});

test('build:prod:pages uses same-origin pages publicPath', () => {
  assert.match(
    pkg.scripts['build:prod:pages'],
    /build-without-local-env\.mjs prod pages/
  );
});

test('deploy:pre-pages builds then uploads to qrveo-admin-pre', () => {
  assert.equal(
    pkg.scripts['deploy:cf:pre'],
    'node scripts/deploy-cf-pages.mjs pre'
  );
  assert.match(
    pkg.scripts['deploy:pre-pages'],
    /build:pre:pages.*deploy:cf:pre/
  );
  assert.ok(pkg.devDependencies.wrangler);
  const toml = readFileSync(join(root, 'wrangler.pre.toml'), 'utf8');
  assert.match(toml, /name\s*=\s*"qrveo-admin-pre"/);
  assert.match(toml, /pages_build_output_dir\s*=\s*"dist"/);
});

test('deploy:prod-pages builds then uploads to qrveo-admin', () => {
  assert.equal(
    pkg.scripts['deploy:cf:prod'],
    'node scripts/deploy-cf-pages.mjs prod'
  );
  assert.match(
    pkg.scripts['deploy:prod-pages'],
    /build:prod:pages.*deploy:cf:prod/
  );
  const toml = readFileSync(join(root, 'wrangler.prod.toml'), 'utf8');
  assert.match(toml, /name\s*=\s*"qrveo-admin"/);
  assert.match(toml, /pages_build_output_dir\s*=\s*"dist"/);
});

test('hash router needs no SPA _redirects (avoids JS MIME as HTML)', () => {
  // VueRouter mode: hash — deep links are /#/... so catch-all /* → index.html
  // is unnecessary and turns missing hashed assets into text/html MIME errors.
  assert.throws(() => readFileSync(join(root, 'public/_redirects')));
  const router = readFileSync(join(root, 'src/router/index.ts'), 'utf8');
  assert.match(router, /mode:\s*['"]hash['"]/);
});

test('pages and private publicPath are same-origin', () => {
  assert.equal(getPublicBase('pages'), '/');
  assert.equal(getPublicBase('private'), '/');
  const config = readFileSync(join(root, 'polyv.config.mjs'), 'utf8');
  assert.match(
    config,
    /import \{ getPublicBase \} from '\.\/scripts\/get-public-base\.mjs'/
  );
  assert.match(config, /return getPublicBase\(assetsEnv\)/);
  assert.doesNotMatch(config, /return getBase\(assetsEnv\)/);
});

test('ksw-console envs publicPath use console CDN under cuplayer-admin/', () => {
  assert.equal(
    getPublicBase('ksw-console-test'),
    'https://test-console.kingswayvideo.com/cuplayer-admin/'
  );
  assert.equal(
    getPublicBase('ksw-console-pre'),
    'https://pre-console-assets.kingswayvideo.com/cuplayer-admin/'
  );
  assert.equal(
    getPublicBase('ksw-console-prod'),
    'https://console-assets.kingswayvideo.com/cuplayer-admin/'
  );
});

test('legacy cuplayer test/prod bases stay unchanged', () => {
  assert.equal(getPublicBase('test'), 'https://test-v.cuplayer.com/v4/');
  assert.equal(getPublicBase('prod'), 'https://v.cuplayer.com/v4/');
  assert.equal(getPublicBase('pre'), 'https://pre-v.cuplayer.com/v4/');
});

test('publish scripts use cuplayer-admin osDirname on ksw-console-*', () => {
  assert.match(pkg.scripts['publish:test'], /--env ksw-console-test/);
  assert.match(pkg.scripts['publish:pre'], /--env ksw-console-pre/);
  assert.match(pkg.scripts['publish:prod'], /--env ksw-console-prod/);
  assert.match(pkg.scripts['publish:test'], /--osDirname cuplayer-admin/);
  assert.match(pkg.scripts['publish:pre'], /--osDirname cuplayer-admin/);
  assert.match(pkg.scripts['publish:prod'], /--osDirname cuplayer-admin/);
});
