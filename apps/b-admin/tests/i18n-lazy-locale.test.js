/**
 * 多语言按需加载：禁止静态 import 全量 locale JSON
 * Run: node --test --test-timeout=10000 tests/i18n-lazy-locale.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const i18nPath = join(__dirname, '../src/intl/i18n.ts');
const indexPath = join(__dirname, '../src/index.ts');

describe('i18n lazy locale loading', () => {
  it('i18n.ts uses dynamic import loaders, not static JSON imports', () => {
    const src = readFileSync(i18nPath, 'utf8');
    assert.doesNotMatch(
      src,
      /import\s+zhCN\s+from\s+['"]@\/intl\/locales\/zh_CN\.json['"]/
    );
    assert.match(src, /localeLoaders/);
    assert.match(src, /import\('@\/intl\/locales\/zh_CN\.json'\)/);
    assert.match(src, /export async function loadLocaleMessages/);
    assert.match(src, /export async function ensureAppLocalesReady/);
    assert.match(src, /export async function switchAppLanguage/);
    assert.match(src, /export function resolveRequestedLanguage/);
    assert.match(src, /hashQuery\?\.get\('lang'\)/);
    assert.match(src, /document\.documentElement\.lang = languageToHtmlTag/);
  });

  it('bootstrap awaits ensureAppLocalesReady', () => {
    const src = readFileSync(indexPath, 'utf8');
    assert.match(src, /ensureAppLocalesReady/);
    assert.match(src, /await ensureAppLocalesReady\(\)/);
  });

  it('language pickers use switchAppLanguage', () => {
    for (const rel of [
      '../src/layout/components/top-nav-bar.vue',
      '../src/pages/login.vue',
      '../src/pages/auth/auth-page-shell.vue',
      '../src/pages/custom-page/editor.vue'
    ]) {
      const src = readFileSync(join(__dirname, rel), 'utf8');
      assert.match(src, /switchAppLanguage/, rel);
      assert.doesNotMatch(
        src,
        /\.changeLanguage\(lang\)/,
        `${rel} should not call changeLanguage directly`
      );
    }
  });

  it('nginx enables gzip for js', () => {
    const conf = readFileSync(
      join(__dirname, '../nginx.conf'),
      'utf8'
    );
    assert.match(conf, /gzip on;/);
    assert.match(conf, /application\/javascript/);
  });
});
