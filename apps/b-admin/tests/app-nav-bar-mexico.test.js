/**
 * QRVidea Mexico: sidebar exposes 内容分类, but not 专辑管理.
 *
 * Run: node --test --test-timeout=10000 tests/app-nav-bar-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const navHeaderFile = path.join(
  process.cwd(),
  'src/layout/components/app-header-nav.vue'
);
const navDataFile = path.join(
  process.cwd(),
  'src/layout/components/app-nav-bar/sidebar-nav.ts'
);
const mainViewFile = path.join(process.cwd(), 'src/layout/main-view.vue');
const shellFile = path.join(process.cwd(), 'src/layout/workspace-shell.vue');
const topBarFile = path.join(
  process.cwd(),
  'src/layout/components/top-nav-bar.vue'
);
const localeDir = path.join(process.cwd(), 'src/intl/locales');
const esLocaleFile = path.join(process.cwd(), 'src/intl/locales/es_ES.json');

test('top navigation includes content category through shared nav data', () => {
  const headerSrc = fs.readFileSync(navHeaderFile, 'utf8');
  const dataSrc = fs.readFileSync(navDataFile, 'utf8');
  assert.match(headerSrc, /buildSidebarNavItems/);
  assert.match(dataSrc, /\/secure\/user-video-category/);
  assert.match(dataSrc, /nav_sidebar\.content_category/);
});

test('Spanish sidebar uses Clasificación de contenido', () => {
  const es = JSON.parse(fs.readFileSync(esLocaleFile, 'utf8'));
  assert.equal(es.nav_sidebar.content_category, 'Clasificación de contenido');
});

test('app-nav-bar omits album nav entry for Mexico branch', () => {
  const src = fs.readFileSync(navHeaderFile, 'utf8');
  assert.doesNotMatch(src, /\/secure\/album/);
  assert.doesNotMatch(src, /nav_sidebar\.album/);
});

test('horizontal top navigation uses hover submenus and preserves controls', () => {
  const navBarSrc = fs.readFileSync(navHeaderFile, 'utf8');
  const shellSrc = fs.readFileSync(shellFile, 'utf8');
  const mainViewSrc = fs.readFileSync(mainViewFile, 'utf8');

  assert.match(navBarSrc, /class="primary-nav"/);
  assert.match(navBarSrc, /@mouseenter="openDropdown\(item\)"/);
  assert.match(navBarSrc, /class="nav-dropdown"/);
  assert.match(navBarSrc, /@click\.prevent="handleNavPick/);
  // 顶栏（品牌区 + 一级导航）与右侧工具条都在 workspace-shell 的头层里渲染
  assert.match(shellSrc, /<app-header-nav \/>/);
  assert.match(shellSrc, /<top-nav-sidebar \/>/);
  assert.doesNotMatch(shellSrc, /sidebar-container/);
  assert.doesNotMatch(mainViewSrc, /sidebar-container/);
});

test('top bar keeps a help entry wired to real pages in every locale', () => {
  const topBarSrc = fs.readFileSync(topBarFile, 'utf8');
  const drawerSrc = fs.readFileSync(navHeaderFile, 'utf8');

  assert.match(topBarSrc, /t\('common_nav\.design_help'\)/);
  assert.match(topBarSrc, /t\('common_nav\.design_settings'\)/);
  assert.match(topBarSrc, /t\('common_nav\.help_center'\)/);
  assert.match(topBarSrc, /tool-dropdown__section--help/);
  assert.match(topBarSrc, /helpList/);
  assert.match(topBarSrc, /\/solutions\/qr-guide/);
  assert.match(topBarSrc, /\/solutions\/acceptance/);
  assert.match(topBarSrc, /\/solutions\/resources/);
  // 联系官方支持只在配置了自有支持渠道时出现，且不得指向厂商站点
  assert.match(topBarSrc, /HAS_SUPPORT_CHANNEL/);
  assert.match(topBarSrc, /SUPPORT_CHANNEL_URL/);
  assert.doesNotMatch(topBarSrc, /cuplayer/i);
  assert.doesNotMatch(drawerSrc, /cuplayer/i);
  // 移动端抽屉与桌面顶栏保持一致的帮助入口
  assert.match(drawerSrc, /helpList/);
  assert.match(drawerSrc, /openHelpFromMobile/);

  for (const locale of ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ja_JP', 'ko_KR']) {
    const json = JSON.parse(fs.readFileSync(path.join(localeDir, locale + '.json'), 'utf8'));
    assert.ok(json.common_nav.help, locale + ' missing common_nav.help');
    assert.ok(
      json.common_nav.design_help,
      locale + ' missing common_nav.design_help'
    );
    assert.ok(
      json.common_nav.design_settings,
      locale + ' missing common_nav.design_settings'
    );
    assert.ok(
      json.common_nav.help_center,
      locale + ' missing common_nav.help_center'
    );
    assert.ok(
      json.common_nav.contact_support,
      locale + ' missing common_nav.contact_support'
    );
    assert.ok(
      json.common_nav.solutions_guide &&
        json.common_nav.solutions_acceptance &&
        json.common_nav.solutions_resources,
      locale + ' missing help destinations'
    );
  }
});
test('primary nav keeps overflow visible so hover panels are not clipped', () => {
  const src = fs.readFileSync(navHeaderFile, 'utf8');
  // 先剥掉注释，避免说明文字里的关键字干扰判断
  const stripComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '');
  const navRule = stripComments(src).match(/\.primary-nav \{[^}]*\}/);
  assert.ok(navRule, '.primary-nav rule not found');
  // overflow: auto/hidden/scroll 会裁剪绝对定位的下拉面板，导致悬停时看不到菜单
  assert.doesNotMatch(
    navRule[0],
    /overflow(-x|-y)?:\s*(auto|hidden|scroll)/,
    'primary-nav must not clip its dropdown panels'
  );
  assert.match(navRule[0], /overflow:\s*visible/);
  // 面板本身仍应存在并绝对定位在导航下方
  assert.match(src, /class="nav-dropdown"/);
  assert.match(src, /\.nav-dropdown \{[\s\S]*?position: absolute/);
});

test('header switches to the drawer menu only after compact translations are exhausted', () => {
  const src = fs.readFileSync(navHeaderFile, 'utf8');
  const compactRule = src.match(/@media \(width <= 1360px\) \{[\s\S]*?\n\}/);

  assert.ok(compactRule, 'compact header breakpoint not found');
  assert.match(compactRule[0], /\.primary-nav \{[\s\S]*?display: none/);
  assert.match(
    compactRule[0],
    /\.mobile-menu-toggle \{[\s\S]*?display: inline-flex/
  );
});

