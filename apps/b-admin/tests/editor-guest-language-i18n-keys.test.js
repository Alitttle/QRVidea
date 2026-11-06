/**
 * Guest editor language picker uses common_nav.lang_* — keys must exist in every main locale.
 * Run: timeout 120 node --test tests/editor-guest-language-i18n-keys.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Must stay in sync with `Language` in `@/store/system-setting` */
const LANGUAGE_CODES = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'];

const LOCALES = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'];

function loadMainLocale(locale) {
  const p = join(__dirname, `../src/intl/locales/${locale}.json`);
  return JSON.parse(readFileSync(p, 'utf8'));
}

test(
  'common_nav language keys exist for guest editor picker',
  { timeout: 15000 },
  () => {
    for (const loc of LOCALES) {
      const messages = loadMainLocale(loc);
      const nav = messages.common_nav;
      assert.ok(nav && typeof nav === 'object', `${loc} common_nav`);
      assert.ok(
        typeof nav.language === 'string' && nav.language.length > 0,
        `${loc} common_nav.language`
      );
      for (const lang of LANGUAGE_CODES) {
        const k = `lang_${lang}`;
        assert.ok(
          typeof nav[k] === 'string' && nav[k].length > 0,
          `${loc} common_nav.${k}`
        );
      }
    }
  }
);
