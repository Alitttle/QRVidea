/**
 * Video Widget presets appear in the Video sidebar via manifest + packs.
 * Run: node --experimental-strip-types --test --test-timeout=15000 tests/video-widgets-presets.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { buildAllPresetArrays } from '../src/pages/custom-page/content-presets.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));

function nestedGet(obj, pathStr) {
  const keys = pathStr.split('.');
  let cur = obj;
  for (const k of keys) {
    if (cur && typeof cur === 'object' && k in cur) cur = cur[k];
    else return undefined;
  }
  return cur;
}

test(
  'video tab lists four widgets last with data-cp-video-widget html',
  { timeout: 15000 },
  () => {
    const pack = JSON.parse(
      readFileSync(
        join(
          __dirname,
          '../src/intl/locales/custom_page_presets/packs/zh_CN.json'
        ),
        'utf8'
      )
    );
    const t = (key) => {
      const v = nestedGet(pack, key);
      return typeof v === 'string' ? v : key;
    };
    const groups = buildAllPresetArrays(t, { locale: 'zh_CN' });
    const ids = groups.video.map((r) => r.id);
    assert.deepEqual(ids.slice(-4), [
      'video-stories',
      'video-carousel',
      'video-grid',
      'video-float'
    ]);
    const kinds = ['stories', 'carousel', 'grid', 'float'];
    ids.slice(-4).forEach((id, i) => {
      const row = groups.video.find((r) => r.id === id);
      assert.ok(row, id);
      assert.match(row.html, new RegExp(`data-cp-video-widget="${kinds[i]}"`));
      assert.match(row.html, /cp-vw__clip/);
      assert.match(row.html, /cp-vw__placeholder/);
      assert.match(row.html, /双击配置视频/);
      assert.doesNotMatch(row.html, /xiaoai\.png/);
    });
    const floatRow = groups.video.find((r) => r.id === 'video-float');
    assert.doesNotMatch(floatRow.html, /position:\s*relative/);
  }
);
