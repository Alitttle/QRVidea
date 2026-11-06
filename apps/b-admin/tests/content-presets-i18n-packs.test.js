/**
 * Ensures custom page preset locale packs stay aligned across languages.
 * Run: node --test --test-timeout=15000 tests/content-presets-i18n-packs.test.js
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

function loadPack(locale) {
  const p = join(
    __dirname,
    `../src/intl/locales/custom_page_presets/packs/${locale}.json`
  );
  return JSON.parse(readFileSync(p, 'utf8'));
}

function collectItemKeys(items) {
  return new Set(Object.keys(items));
}

test(
  'custom_page_presets packs share the same item ids across locales',
  { timeout: 15000 },
  () => {
    const locales = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'];
    const base = loadPack('zh_CN');
    const baseIds = collectItemKeys(base.custom_page_presets.items);
    for (const loc of locales) {
      const pack = loadPack(loc);
      const ids = collectItemKeys(pack.custom_page_presets.items);
      assert.deepEqual(
        [...ids].sort(),
        [...baseIds].sort(),
        `item keys mismatch for ${loc}`
      );
      for (const id of baseIds) {
        const row = pack.custom_page_presets.items[id];
        assert.ok(row.name, `${loc} ${id}.name`);
        assert.ok(row.previewTitle, `${loc} ${id}.previewTitle`);
        assert.ok(row.previewText, `${loc} ${id}.previewText`);
        assert.ok(row.html && row.html.length > 0, `${loc} ${id}.html`);
        assert.ok(Array.isArray(row.exprSlots), `${loc} ${id}.exprSlots`);
      }
    }
  }
);

test(
  'en_US sidebar rows strip CJK via buildAllPresetArrays locale fallback',
  { timeout: 15000 },
  () => {
    const enPack = loadPack('en_US');
    const tEn = (key) => {
      const v = nestedGet(enPack, key);
      return typeof v === 'string' ? v : key;
    };
    const groups = buildAllPresetArrays(tEn, { locale: 'en_US' });
    const title01 = groups.title.find((r) => r.id === 'title-01');
    assert.ok(title01, 'title-01 row');
    assert.ok(
      !/[\u4e00-\u9fff]/.test(title01.previewTitle),
      `previewTitle should be ASCII, got ${title01.previewTitle}`
    );
    assert.match(title01.previewTitle, /Title 1|Company|Profile/i);
    assert.ok(
      !/[\u4e00-\u9fff]/.test(title01.previewText),
      'previewText should be ASCII fallback'
    );
    const title02 = groups.title.find((r) => r.id === 'title-02');
    assert.ok(title02, 'title-02 row');
    assert.ok(
      !/[\u4e00-\u9fff]/.test(title02.previewTitle),
      `title-02 previewTitle still CJK: ${title02.previewTitle}`
    );
    assert.match(title02.previewTitle, /Title 2|Work|Report/i);
    const content01 = groups.content.find((r) => r.id === 'content-01');
    assert.ok(content01, 'content-01 row');
    assert.ok(!/[\u4e00-\u9fff]/.test(content01.name));
    assert.match(
      content01.name,
      /Content 1|Course overview|Topic|Body/i,
      `unexpected content-01 name: ${content01.name}`
    );
  }
);

test(
  'ko_KR sidebar strips Han in list labels (preview html may still contain Han from packs)',
  { timeout: 15000 },
  () => {
    const koPack = loadPack('ko_KR');
    const tKo = (key) => {
      const v = nestedGet(koPack, key);
      return typeof v === 'string' ? v : key;
    };
    const groups = buildAllPresetArrays(tKo, { locale: 'ko_KR' });
    const title01 = groups.title.find((r) => r.id === 'title-01');
    assert.ok(title01, 'title-01 row');
    assert.ok(!/[\u4e00-\u9fff]/.test(title01.name));
    assert.ok(
      /레이아웃|캔버스|[\uac00-\ud7af]/.test(title01.previewText),
      `ko previewText should be Korean copy or strip fallback, got ${title01.previewText}`
    );
  }
);

test(
  'category_level1_tabs preset HTML must not use JS-style // line comments (visible as text)',
  { timeout: 15000 },
  () => {
    for (const loc of ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP']) {
      const pack = loadPack(loc);
      const html =
        pack.custom_page_presets.items.category_level1_tabs?.html || '';
      assert.ok(html.includes('cp-category-tabs'), `${loc} tabs markup`);
      assert.ok(
        !/\n\s*\/\//.test(html),
        `${loc} category_level1_tabs html must not contain newline + // pseudo-comments`
      );
    }
  }
);
