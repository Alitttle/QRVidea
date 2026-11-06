/**
 * Mexico material CDN domain in admin env files.
 *
 * Run: node --test --test-timeout=10000 tests/material-cdn-domain-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const envDir = path.join(rootDir, '..', 'env');

test('mexico env files use Kingsway static material CDN domain', () => {
  for (const file of [
    '.env.dev',
    '.env.prod',
    '.env.pre',
    '.env.local.example'
  ]) {
    const content = fs.readFileSync(path.join(envDir, file), 'utf8');
    assert.match(
      content,
      /VITE_MATERIAL_CDN_DOMAIN\s*=\s*static\.kingswayvideo\.com/,
      `${file} should set VITE_MATERIAL_CDN_DOMAIN`
    );
  }
});

test('custom page templates no longer reference cuplayer material CDN', () => {
  const pageTemplates = fs.readFileSync(
    path.join(rootDir, '..', 'src/pages/custom-page/page-templates.ts'),
    'utf8'
  );
  assert.doesNotMatch(pageTemplates, /material\.cuplayer\.net/);
  assert.doesNotMatch(pageTemplates, /test-material\.cuplayer\.net/);
  assert.match(pageTemplates, /static\.kingswayvideo\.com/);
});

test('material index formatFileSize handles string fileSize from API', () => {
  const indexVue = fs.readFileSync(
    path.join(rootDir, '..', 'src/pages/material/index.vue'),
    'utf8'
  );
  assert.match(indexVue, /function formatFileSize\(bytes: number \| string/);
  assert.match(indexVue, /const n = Number\(bytes\)/);
});

test('resolveMaterialFileUrl rewrites legacy cuplayer material hosts', () => {
  const commonTs = fs.readFileSync(
    path.join(rootDir, '..', 'src/tools/common.ts'),
    'utf8'
  );
  assert.match(commonTs, /resolveMaterialFileUrl/);
  assert.match(commonTs, /test-material\.cuplayer\.net/);
  assert.match(
    fs.readFileSync(
      path.join(rootDir, '..', 'src/pages/material/index.vue'),
      'utf8'
    ),
    /resolveMaterialFileUrl/
  );
});
