/**
 * Ensures outline empty-state text never passes through raw API status strings
 * (avoids Chinese or other server copy when UI locale is non-Chinese).
 * Run: node --test tests/outline-status-i18n-source.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

test(
  'video outline editor surfaces banner description (failed / hints)',
  { timeout: 5000 },
  () => {
    const vue = readFileSync(
      join(__dirname, '../src/pages/secure-video/video-outline-edit.vue'),
      'utf8'
    );
    assert.ok(
      vue.includes('outline-status-alert-desc'),
      'expected secondary line for translated banner.description'
    );
    assert.ok(
      vue.includes('statusBanner?.description'),
      'expected v-if bound to statusBanner.description'
    );
  }
);

test(
  'getOutlineStatusText uses i18n unknown when status is not normalized',
  { timeout: 5000 },
  () => {
    const src = readFileSync(
      join(__dirname, '../src/pages/secure-video/utils/outline-status.ts'),
      'utf8'
    );
    assert.match(
      src,
      /if \(value === undefined\)[\s\S]*?return i18n\.t\('video_outline\.status_label\.unknown'\)/,
      'expected early return to unknown when normalizeOutlineStatus is undefined'
    );
    assert.ok(
      !src.includes("return typeof status === 'string'"),
      'must not echo raw string status in getOutlineStatusText (breaks i18n)'
    );
  }
);
