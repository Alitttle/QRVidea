/**
 * Theme color popover token labels must exist in all main locales.
 * Run: timeout 120 node --test tests/custom-page-editor-theme-i18n.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { THEME_COLOR_FIELDS } from '../src/pages/custom-page/editor-presets.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));

const LOCALES = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'];

function loadMainLocale(locale) {
  const p = join(__dirname, `../src/intl/locales/${locale}.json`);
  return JSON.parse(readFileSync(p, 'utf8'));
}

test(
  'custom_page_editor theme_token_* keys exist for every THEME_COLOR_FIELDS row',
  { timeout: 15000 },
  () => {
    for (const loc of LOCALES) {
      const messages = loadMainLocale(loc);
      const editor = messages.custom_page_editor;
      assert.ok(
        editor && typeof editor === 'object',
        `${loc} custom_page_editor`
      );
      for (const row of THEME_COLOR_FIELDS) {
        const k = row.labelKey;
        assert.ok(
          typeof editor[k] === 'string' && editor[k].length > 0,
          `${loc} custom_page_editor.${k}`
        );
      }
    }
  }
);
