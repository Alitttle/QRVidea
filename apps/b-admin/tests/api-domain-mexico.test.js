/**
 * Mexico API domains for prod/pre environments.
 *
 * Run: node --test --test-timeout=10000 tests/api-domain-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const envDir = path.join(rootDir, '..', 'env');

test('prod and pre env files use qrveo API domains', () => {
  const prod = fs.readFileSync(path.join(envDir, '.env.prod'), 'utf8');
  const pre = fs.readFileSync(path.join(envDir, '.env.pre'), 'utf8');

  assert.match(prod, /API_HOST\s*=\s*https:\/\/api\.qrveo\.com/);
  assert.match(pre, /API_HOST\s*=\s*https:\/\/pre-api\.qrveo\.com/);
  assert.match(pre, /WEB_DOMAIN\s*=\s*https:\/\/pre-console\.qrveo\.com/);
  assert.doesNotMatch(prod, /api\.cuplayer\.com/);
  assert.doesNotMatch(pre, /pre-api\.cuplayer\.com/);
  assert.doesNotMatch(pre, /127\.0\.0\.1:3015/);
});

test('prod and pre env files use qrveo watch domains for copy/jump', () => {
  const prod = fs.readFileSync(path.join(envDir, '.env.prod'), 'utf8');
  const pre = fs.readFileSync(path.join(envDir, '.env.pre'), 'utf8');

  assert.match(pre, /VITE_PLAYER_WATCH_DOMAIN\s*=\s*pre-v\.qrveo\.com/);
  assert.match(pre, /WATCH_DOMAIN\s*=\s*https:\/\/pre-v\.qrveo\.com/);
  assert.match(pre, /VITE_WATCH_DOMAIN\s*=\s*https:\/\/pre-v\.qrveo\.com/);
  assert.doesNotMatch(pre, /pre-m\.kingswayvideo\.com/);

  assert.match(prod, /VITE_PLAYER_WATCH_DOMAIN\s*=\s*v\.qrveo\.com/);
  assert.match(prod, /WATCH_DOMAIN\s*=\s*https:\/\/v\.qrveo\.com/);
  assert.match(prod, /VITE_WATCH_DOMAIN\s*=\s*https:\/\/v\.qrveo\.com/);
  assert.doesNotMatch(prod, /watch\.52player\.net/);
  assert.doesNotMatch(prod, /go\.plvideo\.cn/);
});
