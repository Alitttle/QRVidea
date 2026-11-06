/**
 * Task 3 & 13: dead polyv.ts removed; statistics page redirects to overview.
 * Run: timeout 30s node --test tests/remove-java-api-deps-admin.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

const repoRoot = path.join(import.meta.dirname, '..');

test('polyv.ts dead API file is removed', () => {
  const polyvPath = path.join(repoRoot, 'src/apis/polyv.ts');
  assert.equal(
    fs.existsSync(polyvPath),
    false,
    'src/apis/polyv.ts should be deleted'
  );
});

test('no ORIGINAL_API_HOST references remain in cuplayer-admin src', () => {
  const srcDir = path.join(repoRoot, 'src');
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(ts|vue|js)$/.test(entry.name)) {
        const content = fs.readFileSync(full, 'utf8');
        assert.ok(
          !content.includes('ORIGINAL_API_HOST'),
          `${path.relative(repoRoot, full)} must not reference ORIGINAL_API_HOST`
        );
      }
    }
  };
  walk(srcDir);
});

test('statistics page redirects to overview without iframe or getCookieApi', () => {
  const statisticsPage = path.join(repoRoot, 'src/pages/statistics/index.vue');
  const src = fs.readFileSync(statisticsPage, 'utf8');

  assert.match(src, /router\.replace\(['"]\/secure\/overview['"]\)/);
  assert.doesNotMatch(src, /stat\.cuplayer\.com/);
  assert.doesNotMatch(src, /getCookieApi/);
  assert.doesNotMatch(src, /<iframe/);
});
