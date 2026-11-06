/**
 * Ensures page template picker modal keys and catalog packs stay aligned.
 * Run: timeout 180 pnpm exec node --test --test-timeout=180000 tests/i18n-page-template-modal-keys.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

function getNestedValue(obj, path) {
  const keys = path.split('.');
  let result = obj;
  for (const key of keys) {
    if (result && typeof result === 'object' && key in result) {
      result = result[key];
    } else {
      return path;
    }
  }
  return typeof result === 'string' ? result : path;
}

test(
  'custom_page_template_modal + catalog pack keys exist in all locales',
  { timeout: 180000 },
  () => {
    const localeFiles = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP', 'zh_TW'];
    const modalKeys = [
      'custom_page_template_modal.title',
      'custom_page_template_modal.search_placeholder',
      'custom_page_template_modal.category_all',
      'custom_page_template_modal.category_multi_page_portal',
      'custom_page_template_modal.footer_templates',
      'custom_page_template_modal.theme.ocean'
    ];
    const packLocales = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP', 'zh_TW'];
    const catalogSampleIds = [
      'util-product-manual',
      'portal-training-catalog',
      'lp-restaurant-menu'
    ];
    for (const locale of localeFiles) {
      const pathJson = join(__dirname, `../src/intl/locales/${locale}.json`);
      const json = JSON.parse(readFileSync(pathJson, 'utf8'));
      for (const keyPath of modalKeys) {
        const value = getNestedValue(json, keyPath);
        assert.notEqual(
          value,
          keyPath,
          `${locale} missing or non-string ${keyPath}`
        );
      }
    }
    for (const loc of packLocales) {
      const packPath = join(
        __dirname,
        `../src/intl/locales/custom_page_templates/packs/${loc}.json`
      );
      const pack = JSON.parse(readFileSync(packPath, 'utf8'));
      const items = pack.custom_page_templates.items;
      for (const id of catalogSampleIds) {
        const row = items[id];
        assert.ok(row, `${loc} catalog missing ${id}`);
        assert.ok(row.name.length > 0, `${loc} ${id}.name`);
        assert.ok(row.description.length > 0, `${loc} ${id}.description`);
        assert.ok(
          Array.isArray(row.tags) && row.tags.length > 0,
          `${loc} ${id}.tags`
        );
      }
    }
  }
);

const HANGUL_RE = /[\uAC00-\uD7A3]/;
const CJK_RE = /[\u4e00-\u9fff]/;

test(
  'every locale pack ships items[id].html for every template (build pipeline output)',
  { timeout: 180000 },
  () => {
    const locales = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP', 'zh_TW'];
    const zhPack = JSON.parse(
      readFileSync(
        join(
          __dirname,
          '../src/intl/locales/custom_page_templates/packs/zh_CN.json'
        ),
        'utf8'
      )
    );
    const ids = Object.keys(zhPack.custom_page_templates.items);
    assert.ok(ids.length >= 10, `expected >=10 templates, got ${ids.length}`);
    for (const locale of locales) {
      const pack = JSON.parse(
        readFileSync(
          join(
            __dirname,
            `../src/intl/locales/custom_page_templates/packs/${locale}.json`
          ),
          'utf8'
        )
      );
      const items = pack.custom_page_templates.items;
      for (const id of ids) {
        const item = items[id];
        assert.ok(item, `${locale} pack missing item ${id}`);
        assert.equal(
          typeof item.html,
          'string',
          `${locale} ${id}.html must be a string`
        );
        assert.ok(
          item.html.length > 200,
          `${locale} ${id}.html suspiciously short (${item.html.length} chars)`
        );
        if (locale === 'zh_TW') {
          // Sanity check: chars whose simplified form should never appear after
          // ST-charmap conversion (these all have distinct trad forms).
          assert.doesNotMatch(
            item.html,
            /[产课视页频]/,
            `${locale} ${id}.html still contains simplified-only forms`
          );
        }
      }
    }
  }
);

test(
  'ko_KR / ja_JP template catalog strings are localized (not en_US copy)',
  { timeout: 180000 },
  () => {
    const enPack = JSON.parse(
      readFileSync(
        join(
          __dirname,
          '../src/intl/locales/custom_page_templates/packs/en_US.json'
        ),
        'utf8'
      )
    );
    const koPack = JSON.parse(
      readFileSync(
        join(
          __dirname,
          '../src/intl/locales/custom_page_templates/packs/ko_KR.json'
        ),
        'utf8'
      )
    );
    const jaPack = JSON.parse(
      readFileSync(
        join(
          __dirname,
          '../src/intl/locales/custom_page_templates/packs/ja_JP.json'
        ),
        'utf8'
      )
    );
    const enItems = enPack.custom_page_templates.items;
    const koItems = koPack.custom_page_templates.items;
    const jaItems = jaPack.custom_page_templates.items;
    const sampleIds = [
      'util-product-manual',
      'portal-training-catalog',
      'lp-restaurant-menu',
      'immersive-fashion-drop'
    ];
    for (const id of sampleIds) {
      const en = enItems[id];
      const ko = koItems[id];
      const ja = jaItems[id];
      assert.ok(ko, `ko missing ${id}`);
      assert.ok(ja, `ja missing ${id}`);
      assert.notEqual(
        ko.name,
        en.name,
        `ko_KR name should not mirror en_US for ${id}`
      );
      assert.notEqual(
        ko.description,
        en.description,
        `ko_KR description should not mirror en_US for ${id}`
      );
      assert.ok(
        HANGUL_RE.test(ko.name) || HANGUL_RE.test(ko.description),
        `ko_KR entry ${id} should contain Hangul in name or description`
      );
      assert.notEqual(
        ja.name,
        en.name,
        `ja_JP name should not mirror en_US for ${id}`
      );
      assert.notEqual(
        ja.description,
        en.description,
        `ja_JP description should not mirror en_US for ${id}`
      );
    }
  }
);
