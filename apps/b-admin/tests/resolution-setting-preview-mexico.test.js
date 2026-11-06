/**
 * Quality preview uses the selected WxH aspect, not a locked 16:9 box.
 *
 * Run: node --experimental-strip-types --test --test-timeout=10000 tests/resolution-setting-preview-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const settingVue = fs.readFileSync(
  path.join(
    rootDir,
    '..',
    'src/pages/secure-video/resolution-setting/index.vue'
  ),
  'utf8'
);

test('resolution setting preview follows selected WxH and embed player', () => {
  assert.match(settingVue, /resolutionAspectPair/);
  assert.match(settingVue, /--preview-ar-w/);
  assert.match(settingVue, /--preview-ar-h/);
  assert.match(
    settingVue,
    /aspect-ratio:\s*var\(--preview-ar-w,\s*16\)\s*\/\s*var\(--preview-ar-h,\s*9\)/
  );
  assert.doesNotMatch(settingVue, /aspect-ratio:\s*16\s*\/\s*9/);
  assert.doesNotMatch(settingVue, /height:\s*400px/);
  assert.match(settingVue, /\bembed\b/);
  assert.match(settingVue, /position:\s*absolute/);
  assert.match(settingVue, /inset:\s*0/);
});
