import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();
const read = (relativePath) =>
  fs.readFileSync(path.join(root, relativePath), 'utf8');

test('brand slogan and translated home hero stay aligned', () => {
  const slogan = '扫码即看·数据即见';
  const brand = read('src/constants/brand.ts');
  const header = read('src/layout/components/app-header-nav.vue');
  const home = read('src/pages/overview/index.vue');
  const html = read('index.html');
  const zhCN = JSON.parse(read('src/intl/locales/zh_CN.json'));

  assert.match(brand, new RegExp(slogan));
  assert.match(header, /BRAND_SLOGAN/);
  assert.match(header, /brand-entry__copy/);
  assert.match(home, /home_page\.hero_title/);
  assert.equal(zhCN.home_page.hero_title, slogan);
  assert.match(html, new RegExp(`${slogan} \\| QRVeo`));
});

test('home page includes actionable dashboard and mobile navigation', () => {
  const home = read('src/pages/overview/index.vue');
  const header = read('src/layout/components/app-header-nav.vue');

  for (const pattern of [
    /home-quick-section/,
    /home-pulse-section/,
    /workspace-grid/,
    /growth-steps/,
    /recent-panel/,
    /resource-panel/,
    /help-item/,
    /MerchantReadinessSection/,
    /MerchantTutorialDialog/,
    /loadDashboard/,
    /toggleHelp/,
    /scrollToTop/
  ]) {
    assert.match(home, pattern);
  }

  for (const pattern of [
    /mobile-menu-toggle/,
    /mobile-drawer/,
    /mobile-nav-children/,
    /mobile-language__grid/,
    /switchAppLanguage/,
    /logoutFromMobile/
  ]) {
    assert.match(header, pattern);
  }
});

test('merchant readiness covers audience, case, plans, QR and device checks', () => {
  const readiness = read(
    'src/pages/overview/components/MerchantReadinessSection.vue'
  );
  const tutorial = read(
    'src/pages/overview/components/MerchantTutorialDialog.vue'
  );

  for (const pattern of [
    /readiness_audience_title/,
    /readiness_case_title/,
    /readiness_plan_title/,
    /ACCOUNT_UPGRADE_PLANS/,
    /QRCodeStyling/,
    /canPlayType/,
    /#\/\?tutorial=1/,
    /id="merchant-plan-options"/,
    /id="merchant-plan-compare"/,
    /PLAN_COMPARE_SECTIONS/,
    /togglePlanCompare/,
    /scrollToPlans/,
    /plan\.rows\.map/,
    /merchant-plan-card__cta/,
    /\/register/,
    /\/secure\/upload/
  ]) {
    assert.match(readiness, pattern);
  }

  for (const pattern of [
    /flow_step_content/,
    /flow_step_reach/,
    /flow_step_capture/,
    /flow_step_growth/,
    /tutorial_review_title/
  ]) {
    assert.match(tutorial, pattern);
  }
});

test('guest navigation and search remain actionable after logout', () => {
  const header = read('src/layout/components/app-header-nav.vue');
  const search = read('src/pages/overview/components/HomeGlobalSearch.vue');

  assert.doesNotMatch(header, /if \(!hasUser\.value\) \{\s*return \[\];/);
  assert.match(search, /home-search__empty-actions/);
  assert.match(search, /account_upgrade\.compare_link/);
  assert.match(search, /\/solutions\/plans/);
  assert.match(
    search,
    /v-if="!hasUser"[\s\S]*?to="\/login"[\s\S]*?to="\/register"/
  );
});

test('navigation parents expand menus without navigating', () => {
  const header = read('src/layout/components/app-header-nav.vue');

  assert.match(
    header,
    /v-if="item\.children\?\.length"[\s\S]*?class="nav-trigger"[\s\S]*?:aria-expanded="openMenuPath === item\.path"[\s\S]*?@click\.stop="openDropdown\(item\)"/
  );
  assert.match(
    header,
    /v-else[\s\S]*?:href="`#\$\{resolveNavTarget\(item\)\}`"[\s\S]*?@click\.prevent="handleNavPick/
  );
  assert.match(
    header,
    /class="mobile-nav-group__label"[\s\S]*?@click="toggleMobileGroup\(item\)"/
  );
  assert.match(header, /navigateFromMobile\(resolveNavTarget\(child\)\)/);
});

test('all secure subpages receive a shared back-home entry', () => {
  const appMain = read('src/layout/components/app-main.vue');
  assert.match(appMain, /app-main__home-link/);
  assert.match(appMain, /to="\/"/);
  assert.match(appMain, /common_nav\.back_home/);
  assert.match(appMain, /showBackLink && !isHomePage/);
  assert.match(appMain, /<slot v-if="\$slots\.default" \/>/);
  assert.match(appMain, /<router-view v-else \/>/);
});

test('home material totals send every backend-supported material type', () => {
  const home = read('src/pages/overview/index.vue');
  assert.match(home, /\['video', 'audio', 'image', 'pdf'\] as const/);
  assert.match(
    home,
    /getMaterialListApi\(\{\s*type,\s*page: 1,\s*pageSize: 1\s*\}\)/
  );
});

test('public root uses the same workspace version for guest and member', () => {
  const router = read('src/router/index.ts');
  const gateway = read('src/pages/home/index.vue');
  const shell = read('src/layout/workspace-shell.vue');
  const overview = read('src/pages/overview/index.vue');
  assert.match(
    router,
    /path:\s*'\/',\s*component:\s*\(\)\s*=>\s*import\('@\/pages\/home\/index\.vue'\)/
  );
  assert.match(
    router,
    /path:\s*'\/login',\s*component:\s*\(\)\s*=>\s*import\('@\/pages\/login\.vue'\)/
  );
  assert.match(gateway, /<workspace-shell>/);
  assert.match(gateway, /<overview-page \/>/);
  assert.match(
    router,
    /to\.path === '\/' && getStoredAuthToken\(\)[\s\S]*?path: '\/secure\/overview'/
  );
  assert.match(shell, /if \(getStoredAuthToken\(\)\)/);
  assert.match(overview, /if \(getStoredAuthToken\(\)\)/);
});

test('user-system menu resolves to a registered page', () => {
  const router = read('src/router/index.ts');
  const header = read('src/layout/components/app-header-nav.vue');
  const sidebar = read('src/layout/components/app-nav-bar/sidebar-nav.ts');

  assert.match(sidebar, /path: '\/secure\/user'/);
  assert.match(sidebar, /path: '\/secure\/user-list'/);
  assert.match(
    header,
    /item\.path === '\/secure\/user'[\s\S]*?target = '\/secure\/user-list'/
  );
  assert.match(router, /path: 'user',\s*redirect: '\/secure\/user-list'/);
});

test('new home translations are complete in every supported locale', () => {
  const home = [
    read('src/pages/overview/index.vue'),
    read('src/pages/overview/components/MerchantReadinessSection.vue'),
    read('src/pages/overview/components/MerchantTutorialDialog.vue')
  ].join('\n');
  const usedKeys = [
    ...new Set(
      [...home.matchAll(/home_page\.([a-z0-9_]+)/g)].map((match) => match[1])
    )
  ];

  for (const language of [
    'zh_CN',
    'zh_TW',
    'en_US',
    'es_ES',
    'ja_JP',
    'ko_KR'
  ]) {
    const locale = JSON.parse(read(`src/intl/locales/${language}.json`));
    for (const key of usedKeys) {
      assert.equal(
        typeof locale.home_page[key],
        'string',
        `${language} is missing home_page.${key}`
      );
    }
  }
});
