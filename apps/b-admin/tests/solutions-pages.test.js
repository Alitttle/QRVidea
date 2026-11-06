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

test('primary navigation includes the solution menu and mobile trial action', () => {
  const header = read('src/layout/components/app-header-nav.vue');
  const topNav = read('src/layout/components/top-nav-bar.vue');
  // 方案只保留方案专属项；教程 / 验收 / 资源统一收进「帮助」，不再两处重复
  for (const key of ['solutions_plans', 'solutions_cases']) {
    assert.match(header, new RegExp('common_nav\\.' + key));
  }
  const solutionStart = header.indexOf("path: '/solutions/plans'");
  const solutionBlock = header.slice(
    solutionStart,
    header.indexOf('const items = buildSidebarNavItems', solutionStart),
  );
  assert.ok(solutionBlock.length > 60, 'solution menu block not found');
  for (const key of [
    'solutions_guide',
    'solutions_acceptance',
    'solutions_resources'
  ]) {
    assert.ok(
      !solutionBlock.includes('common_nav.' + key),
      '方案 must not duplicate ' + key
    );
    assert.ok(
      topNav.includes('common_nav.' + key),
      '帮助 must expose ' + key
    );
  }
  assert.match(header, /path:\s*\'\/solutions\/plans\'/);
  assert.match(header, /path:\s*\'\/solutions\/cases\'/);
  // 「方案」分组已取消，不应再作为一级菜单标题出现
  assert.doesNotMatch(header, /title: t\'common_nav\.solutions\'/);
  assert.match(header, /navigateFromMobile\('\/solutions\/trial'\)/);
  assert.match(topNav, /to="\/solutions\/trial"/);
  assert.doesNotMatch(
    topNav,
    /v-if="!hasUser"[\s\S]{0,120}class="tool-link tool-link--trial"/
  );
  assert.match(header, /resolveGuestDemoPath/);
  assert.doesNotMatch(header, /navigateFromMobile\('\/solutions\/demo'\)/);
  assert.doesNotMatch(topNav, /to="\/solutions\/demo"/);
});

test('right-side hover menus share one panel and close on leave', () => {
  const topNav = read('src/layout/components/top-nav-bar.vue');
  // 设计与帮助、语言两个右侧菜单共用一个开合状态：同一时刻只展开一个，移出即关闭
  assert.match(topNav, /const openMenu = ref<ToolMenuName>/);
  assert.equal(
    (topNav.match(/@mouseenter=/g) || []).length,
    2,
    'design-help / language 都应有悬停展开',
  );
  assert.equal(
    (topNav.match(/@mouseleave=/g) || []).length,
    2,
    '每个菜单都必须在鼠标移出后关闭',
  );
  assert.equal(
    (topNav.match(/role="menu"/g) || []).length,
    2,
    '两个面板应使用统一样式',
  );
  assert.match(topNav, /\.tool-dropdown \{[\s\S]*?border-radius: 16px/);
  assert.doesNotMatch(topNav, /trigger=\.hover\./);
});

test('trial remains available after login on desktop and mobile', () => {
  const header = read('src/layout/components/app-header-nav.vue');
  const topNav = read('src/layout/components/top-nav-bar.vue');
  const overview = read('src/pages/overview/index.vue');
  assert.match(
    topNav,
    /class="tool-link tool-link--trial"\s+to="\/solutions\/trial"/
  );
  assert.match(header, /@click="navigateFromMobile\('\/solutions\/trial'\)"/);
  assert.match(topNav, /\.tool-link:not\(\.tool-link--trial\)/);
  assert.match(
    overview,
    /:class="\s*hasUser \? 'home-button--ghost' : 'home-button--primary'\s*"\s+to="\/solutions\/trial"/
  );
});

function onlyCode(src) {
  return src
    .split('\n')
    .filter((line) => !/^\s*\/\/|^\s*\*|^\s*\/\*/.test(line))
    .join('\n');
}
test('home plan cards open details while payment lives on the detail page', () => {
  const homePlans = read(
    'src/pages/overview/components/MerchantReadinessSection.vue'
  );
  const detailPage = read('src/pages/solutions/plans.vue');
  assert.match(homePlans, /detailRoute:\s*`\/solutions\/plans\?plan=/);
  assert.match(homePlans, /:to="plan\.detailRoute"/);
  assert.doesNotMatch(homePlans, /paymentUrl/);
  assert.match(detailPage, /selected-plan-detail/);
  // 详情页的支付入口改为应用内收银台，未登录先登录并携带档位意图
  assert.doesNotMatch(
    onlyCode(detailPage),
    /externalPayment|buildPaymentDocumentUrl|paymentUrl|EXTERNAL_PACKAGE_IDS/
  );
  assert.match(detailPage, /async function handlePay\(\) \{/);
  assert.match(detailPage, /startStripePackageCheckout\(productId\)/);
  assert.doesNotMatch(onlyCode(detailPage), /payTarget/);
  assert.doesNotMatch(detailPage, /target=\"_blank\"/);
});

test('trial page validates, detects duplicates, persists and confirms submission', () => {
  const trial = read('src/pages/solutions/trial.vue');
  for (const pattern of [
    /validateAll/,
    /emailError/,
    /videosError/,
    /agreeError/,
    /duplicate/,
    /localStorage\.setItem/,
    /submitting/,
    /solution-success/,
    /requestRef/,
    /to="\/register"/
  ]) {
    assert.match(trial, pattern);
  }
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
    /to="\/solutions\/trial"/
  ]) {
    assert.match(demo, pattern);
  }
  assert.match(router, /path:\s*'demo'/);
  assert.match(router, /resolveGuestDemoPath\(to\.path,\s*to\.query\)/);
  assert.doesNotMatch(demo, /\/secure\//);
});

test('guest protected routes resolve to local feature pages instead of login', () => {
  assert.equal(
    resolveGuestDemoPath('/secure/overview'),
    '/solutions/demo/overview'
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
