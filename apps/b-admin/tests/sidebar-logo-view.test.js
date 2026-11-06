/**
 * Sidebar logo header: dark navy + inline brand mark + white wordmark.
 * Run: timeout 60 node --test --test-timeout=10000 tests/sidebar-logo-view.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

const logoView = readFileSync(
  join(__dirname, '../src/layout/components/app-nav-bar/logo-view.vue'),
  'utf8'
);

test('sidebar logo header uses dark navy background instead of brand blue', () => {
  assert.doesNotMatch(logoView, /background-color:\s*#0070ed/);
  assert.match(logoView, /rgb\(23,\s*37,\s*84\)/);
});

test('sidebar brand uses mark + white wordmark without contrast pill', () => {
  assert.match(logoView, /\.sidebar-brand-mark/);
  assert.match(logoView, /\.sidebar-brand-wordmark[\s\S]*color:\s*#(?:fff|FFFFFF)\b/);
  assert.doesNotMatch(logoView, /\.sidebar-brand[\s\S]*background:\s*#fff/);
  assert.doesNotMatch(logoView, /box-shadow/);
  assert.match(logoView, /height:\s*28px/);
});
