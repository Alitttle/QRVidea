import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const LOCALES = ['zh_CN', 'zh_TW', 'en_US', 'ja_JP', 'ko_KR'] as const;

function loadLocale(loc: string): Record<string, unknown> {
  const path = join(__dirname, `../src/intl/locales/${loc}.json`);
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
}

function getNested(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in acc) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

test('nav_sidebar Super QR keys exist in all locales', () => {
  const keys = [
    'nav_sidebar.custom_page',
    'nav_sidebar.custom_page_create',
    'nav_sidebar.custom_page_manage',
    'custom_page_list.title',
    'custom_page_list.create_page'
  ];
  for (const loc of LOCALES) {
    const json = loadLocale(loc);
    for (const key of keys) {
      const value = getNested(json, key);
      assert.equal(typeof value, 'string', `${loc} ${key}`);
      assert.ok(String(value).length > 0, `${loc} ${key} should be non-empty`);
    }
  }
});

test('zh_CN product shell uses 聚合页', () => {
  const json = loadLocale('zh_CN');
  const samples = [
    'nav_sidebar.custom_page',
    'custom_page_list.title',
    'custom_page_list.tips_1',
    'page_overview.watch_conversion_today',
    'page_overview.watch_conversion_scope',
    'page_overview.watch_funnel_title',
    'page_overview.watch_section_desc'
  ];
  for (const key of samples) {
    const value = String(getNested(json, key));
    assert.ok(
      !value.includes('图文二维码') &&
        !value.includes('超级二维码') &&
        !value.includes('图文转化'),
      `${key} still has old product wording: ${value}`
    );
    assert.ok(value.includes('聚合页'), `${key} missing 聚合页: ${value}`);
  }
  assert.equal(getNested(json, 'nav_sidebar.custom_page_create'), '创建聚合页');
  assert.equal(getNested(json, 'nav_sidebar.custom_page_manage'), '聚合页管理');
  assert.equal(getNested(json, 'nav_sidebar.video_group'), '内容二维码');
});

test('en_US and es_ES use aggregate-page short name', () => {
  const en = loadLocale('en_US');
  assert.equal(getNested(en, 'nav_sidebar.custom_page'), 'Aggregate page');
  assert.equal(
    getNested(en, 'nav_sidebar.custom_page_create'),
    'Create aggregate page'
  );
  assert.equal(
    getNested(en, 'nav_sidebar.custom_page_manage'),
    'Manage aggregate pages'
  );
  assert.equal(getNested(en, 'custom_page_list.create_page'), 'Create page');
  assert.equal(getNested(en, 'nav_sidebar.video_group'), 'Content QR');

  const es = loadLocale('es_ES');
  assert.equal(getNested(es, 'nav_sidebar.custom_page'), 'Página agregada');
  assert.equal(
    getNested(es, 'nav_sidebar.custom_page_create'),
    'Crear página agregada'
  );
  assert.equal(
    getNested(es, 'nav_sidebar.custom_page_manage'),
    'Gestión de páginas agregadas'
  );
  assert.equal(getNested(es, 'nav_sidebar.video_group'), 'QR de contenido');
});

test('zh_TW ja_JP ko_KR child labels match aggregate-page parent', () => {
  const zhTW = loadLocale('zh_TW');
  assert.equal(getNested(zhTW, 'nav_sidebar.custom_page'), '聚合頁');
  assert.equal(getNested(zhTW, 'nav_sidebar.custom_page_create'), '建立聚合頁');
  assert.equal(getNested(zhTW, 'nav_sidebar.custom_page_manage'), '聚合頁管理');

  const ja = loadLocale('ja_JP');
  assert.equal(getNested(ja, 'nav_sidebar.custom_page'), '集約ページ');
  assert.equal(
    getNested(ja, 'nav_sidebar.custom_page_create'),
    '集約ページを作成'
  );
  assert.equal(
    getNested(ja, 'nav_sidebar.custom_page_manage'),
    '集約ページ管理'
  );

  const ko = loadLocale('ko_KR');
  assert.equal(getNested(ko, 'nav_sidebar.custom_page'), '집계 페이지');
  assert.equal(
    getNested(ko, 'nav_sidebar.custom_page_create'),
    '집계 페이지 만들기'
  );
  assert.equal(
    getNested(ko, 'nav_sidebar.custom_page_manage'),
    '집계 페이지 관리'
  );
});
