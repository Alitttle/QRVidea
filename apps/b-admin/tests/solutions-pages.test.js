import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { resolveGuestDemoPath } from '../src/utils/guest-demo-route.ts';

const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('solution routes expose every requested page and trial flow', () => {
  const router = read('src/router/index.ts');
  for (const path of [
    'plans',
    'cases',
    'qr-guide',
    'acceptance',
    'resources',
    'trial',
    'demo',
    'demo/overview',
    'demo/videos',
    'demo/videos/library',
    'demo/videos/columns',
    'demo/videos/albums',
    'demo/videos/categories',
    'demo/videos/recycle-bin',
    'demo/qr',
    'demo/pages',
    'demo/pages/manage',
    'demo/pages/templates',
    'demo/pages/create',
    'demo/users',
    'demo/users/list',
    'demo/users/messages',
    'demo/users/tags',
    'demo/materials',
    'demo/materials/assets',
    'demo/materials/categories',
    'demo/settings',
    'demo/account/profile',
    'demo/account/members',
    'demo/account/password'
  ]) {
    assert.match(router, new RegExp(`path:\\s*'${path}'`));
  }
  assert.match(
    router,
    /component:\s*\(\)\s*=>\s*import\('@\/layout\/solution-view\.vue'\)/
  );
  assert.match(
    router,
    /path:\s*'demo\/materials\/categories'[\s\S]*?initialView:\s*'material-categories'/
  );
});

test('desktop and mobile navigation keep the help pages and omit payment and trial links', () => {
  const header = read('src/layout/components/app-header-nav.vue');
  const topNav = read('src/layout/components/top-nav-bar.vue');
  assert.match(header, /resolveGuestDemoPath/);
  assert.doesNotMatch(header + topNav, /\/solutions\/(?:plans|trial)/);
  for (const key of ['solutions_guide', 'solutions_acceptance', 'solutions_resources']) {
    assert.ok(topNav.includes('common_nav.' + key), 'help should expose ' + key);
  }
});

test('right-side hover menus share one panel and close on leave', () => {
  const topNav = read('src/layout/components/top-nav-bar.vue');
  // 设计与帮助、语言两个右侧菜单共用一个开合状态：同一时刻只展开一个，移出即关闭
  assert.match(topNav, /const openMenu = ref<ToolMenuName>/);
  assert.equal(
    (topNav.match(/@mouseenter=/g) || []).length,
    3,
    '设计帮助、语言和账户菜单均可悬停展开',
  );
  assert.equal(
    (topNav.match(/@mouseleave=/g) || []).length,
    3,
    '每个菜单都必须在鼠标移出后关闭',
  );
  assert.equal(
    (topNav.match(/role="menu"/g) || []).length,
    3,
    '三个面板使用统一样式',
  );
  assert.match(topNav, /\.tool-dropdown \{[\s\S]*?border-radius: 16px/);
  assert.doesNotMatch(topNav, /trigger=\.hover\./);
});

test('old commercial URLs redirect and account widgets expose no commercial entry', () => {
  const router = read('src/router/index.ts');
  assert.match(router, /path: 'plans',\s*redirect: '\/solutions\/resources'/);
  assert.match(router, /path: 'trial',\s*redirect: '\/secure\/overview'/);
  assert.match(router, /path: 'upgrade',\s*redirect: '\/secure\/account-info'/);
  assert.match(router, /path: 'plan-usage',\s*redirect: '\/platform-admin\/accounts'/);
  const sidebar = read('src/layout/components/account-summary-card.vue');
  const overview = read('src/pages/overview/index.vue');
  const integration = read('public/trial-integration.js');
  assert.match(sidebar, /account-summary__identity/);
  assert.doesNotMatch(sidebar + overview, /\/solutions\/(?:plans|trial)|readiness_buyout_plan/);
  assert.doesNotMatch(integration, /ensureUserMenuPlans|14天免费试用|free trial/i);
});

test('QR guide, acceptance and resources provide real client-side interactions', () => {
  const guide = read('src/pages/solutions/qr-guide.vue');
  const acceptance = read('src/pages/solutions/acceptance.vue');
  const resources = read('src/pages/solutions/resources.vue');

  assert.match(guide, /new QRCodeStyling/);
  assert.match(guide, /qrCode\?\.download/);
  assert.match(guide, /navigator\.clipboard/);
  assert.match(guide, /runDeviceCheck/);

  assert.match(acceptance, /localStorage\.setItem/);
  assert.match(acceptance, /exportEvidence/);
  assert.match(acceptance, /window\.print/);
  assert.match(acceptance, /resetChecks/);
  assert.match(acceptance, /solution-progress/);

  assert.match(resources, /downloadManifest/);
  assert.match(resources, /navigator\.clipboard/);
  assert.match(resources, /deliveryPages/);
});

test('guest demo is public, isolated and supports real client-side interactions', () => {
  const demo = read('src/pages/solutions/demo.vue');
  const router = read('src/router/index.ts');
  for (const pattern of [
    /qrveo-public-demo-v1/,
    /localStorage\.setItem/,
    /copy\.demo\.upload/,
    /new QRCodeStyling/,
    /copyQrLink/,
    /saveDemoPage/,
    /addLead/,
    /addMaterial/,
    /previewContent/,
    /to="\/secure\/overview"/
  ]) {
    assert.match(demo, pattern);
  }
  assert.match(router, /path:\s*'demo'/);
  assert.match(router, /resolveGuestDemoPath\(to\.path,\s*to\.query\)/);
  assert.doesNotMatch(demo, /\/secure\/(?!overview)/);
});

test('guest protected routes resolve to local feature pages instead of login', () => {
  assert.equal(
    resolveGuestDemoPath('/secure/overview'),
    '/'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/video/edit/abc'),
    '/solutions/demo/videos/library'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/video-column/create'),
    '/solutions/demo/videos/columns'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/album/1/content-setting'),
    '/solutions/demo/videos/albums'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/video-recycle-bin'),
    '/solutions/demo/videos/recycle-bin'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/custom-page/create'),
    '/solutions/demo/pages/templates'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/custom-page'),
    '/solutions/demo/pages/manage'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/user-list'),
    '/solutions/demo/users/list'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/user-messages'),
    '/solutions/demo/users/messages'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/user-tags'),
    '/solutions/demo/users/tags'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/material'),
    '/solutions/demo/materials/assets'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/material', { view: 'categories' }),
    '/solutions/demo/materials/categories'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/global-setting/video'),
    '/solutions/demo/account/profile'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/sub-accounts'),
    '/solutions/demo/account/members'
  );
  assert.equal(
    resolveGuestDemoPath('/secure/change-password'),
    '/solutions/demo/account/password'
  );
  assert.equal(resolveGuestDemoPath('/login'), null);
});
