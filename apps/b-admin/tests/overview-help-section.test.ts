import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');
const overviewPagePath = join(rootDir, 'src/pages/overview/index.vue');

const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
const helpTitleKeys = [
  'help_single_video',
  'help_dir_list',
  'help_album_list',
  'help_website',
  'help_wechat'
];
function getNestedValue(obj: unknown, path: string): string {
  const keys = path.split('.');
  let result: unknown = obj;
  for (const key of keys) {
    if (result && typeof result === 'object' && key in result) {
      result = (result as Record<string, unknown>)[key];
    } else {
      return path;
    }
  }
  return typeof result === 'string' ? result : path;
}

test(
  'overview page does not render the help tutorial section',
  { timeout: 8000 },
  () => {
    const source = readFileSync(overviewPagePath, 'utf8');
    assert.doesNotMatch(source, /OverviewHelpSection/);
    assert.doesNotMatch(source, /page_overview\.help_title/);
    assert.doesNotMatch(source, /help_single_video/);
  }
);

test(
  'overview help section i18n keys exist in all locales',
  { timeout: 8000 },
  () => {
    const keyPaths = [
      'page_overview.help_title',
      'page_overview.more',
      ...helpTitleKeys.map((key) => `page_overview.${key}`)
    ];

    for (const locale of localeFiles) {
      const path = join(rootDir, `src/intl/locales/${locale}.json`);
      const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
        string,
        unknown
      >;

      for (const keyPath of keyPaths) {
        assert.notEqual(getNestedValue(json, keyPath), keyPath);
      }
    }
  }
);
