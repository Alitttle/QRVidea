<template>
  <div class="app-header-nav">
    <a
      class="official-entry"
      :href="BRAND_SITE_URL"
      :aria-label="t('login_page.back_official')"
    >
      <PwcIconLeft class="official-entry__icon" aria-hidden="true" />
      <span class="official-entry__label">
        {{ t('login_page.back_official') }}
      </span>
    </a>

    <nav
      v-if="false"
      class="primary-nav"
      :aria-label="t('common_nav.main_navigation')"
    >
      <div
        v-for="(item, itemIndex) in routeNavItem"
        :key="item.path"
        class="nav-group"
        :class="{
          'nav-group--active': isNavItemActive(item),
          'nav-group--open': openMenuPath === item.path
        }"
        @mouseenter="openDropdown(item)"
        @mouseleave="closeDropdown(item)"
        @focusin="openDropdown(item)"
        @focusout="handleFocusOut($event, item)"
        @keydown.esc="closeDropdown(item)"
      >
        <button
          v-if="item.children?.length"
          type="button"
          class="nav-trigger"
          aria-haspopup="menu"
          :aria-controls="`nav-menu-${itemIndex}`"
          :aria-expanded="openMenuPath === item.path"
          @click.stop="openDropdown(item)"
        >
          <span class="nav-trigger__label">{{ item.title }}</span>
          <span v-if="item.isBeta" class="nav-badge nav-badge--beta">Beta</span>
        </button>

        <a
          v-else
          class="nav-trigger"
          :href="`#${resolveNavTarget(item)}`"
          :aria-current="isNavItemActive(item) ? 'page' : undefined"
          @click.prevent="handleNavPick(resolveNavTarget(item))"
        >
          <span class="nav-trigger__label">{{ item.title }}</span>
          <span v-if="item.isBeta" class="nav-badge nav-badge--beta">Beta</span>
        </a>

        <button
          v-if="item.children?.length"
          type="button"
          class="nav-trigger__caret"
          :aria-label="t('common_nav.expand_menu', { name: item.title })"
          :aria-expanded="openMenuPath === item.path"
          @mouseenter="openDropdown(item)"
          @click.stop="toggleDropdown(item)"
        >
          <span class="nav-chevron" aria-hidden="true"></span>
        </button>

        <transition name="nav-dropdown">
          <div
            v-if="item.children?.length && openMenuPath === item.path"
            :id="`nav-menu-${itemIndex}`"
            class="nav-dropdown"
            role="menu"
            @mouseenter="openDropdown(item)"
          >
            <div class="nav-dropdown__heading">
              <span>{{ item.title }}</span>
              <span class="nav-dropdown__line" aria-hidden="true"></span>
            </div>
            <a
              v-for="child in item.children"
              :key="`${item.path}-${resolveNavTarget(child)}`"
              class="nav-dropdown__item"
              :class="{ 'nav-dropdown__item--active': isChildActive(child) }"
              :href="`#${resolveNavTarget(child)}`"
              role="menuitem"
              @click.prevent="handleNavPick(resolveNavTarget(child))"
            >
              <span class="nav-dropdown__item-label">{{ child.title }}</span>
              <span v-if="child.isNew" class="nav-badge nav-badge--new">
                New
              </span>
              <span class="nav-dropdown__item-arrow" aria-hidden="true">→</span>
            </a>
          </div>
        </transition>
      </div>
    </nav>

    <div v-if="!hasUser" class="mobile-auth-entry">
      <button type="button" @click="openMobileAuth('login')">
        {{ t('common_nav.login') }}
      </button>
      <span aria-hidden="true">/</span>
      <button type="button" @click="openMobileAuth('register')">
        {{ t('common_nav.register') }}
      </button>
    </div>

    <button
      ref="mobileMenuButton"
      type="button"
      class="mobile-menu-toggle"
      :class="{ 'mobile-menu-toggle--open': mobileMenuOpen }"
      :aria-expanded="mobileMenuOpen ? 'true' : 'false'"
      :aria-label="t('common_nav.mobile_menu')"
      @click="mobileMenuOpen = !mobileMenuOpen"
    >
      <span></span>
      <span></span>
    </button>

    <transition name="mobile-drawer">
      <div v-if="mobileMenuOpen" class="mobile-drawer-root">
        <button
          type="button"
          class="mobile-drawer-backdrop"
          :aria-label="t('common_nav.close_menu')"
          @click="mobileMenuOpen = false"
        ></button>
        <aside
          class="mobile-drawer"
          role="dialog"
          aria-modal="true"
          :aria-label="t('common_nav.mobile_menu')"
          @keydown.esc="mobileMenuOpen = false"
        >
          <header class="mobile-drawer__head">
            <div>
              <strong>{{ t('common_nav.brand_slogan') || BRAND_SLOGAN }}</strong>
              <span>{{ t('common_nav.product_subtitle') }}</span>
            </div>
            <button
              ref="mobileCloseButton"
              type="button"
              class="mobile-drawer__close"
              :aria-label="t('common_nav.close_menu')"
              @click="mobileMenuOpen = false"
            >
              ×
            </button>
          </header>

          <div class="mobile-drawer__body">
            <nav
              class="mobile-primary-nav"
              :aria-label="t('common_nav.main_navigation')"
            >
              <section
                v-for="item in routeNavItem"
                :key="`mobile-${item.path}`"
                class="mobile-nav-group"
                :class="{ 'is-active': isNavItemActive(item) }"
              >
                <div class="mobile-nav-group__head">
                  <a
                    v-if="!item.children?.length"
                    :href="`#${resolveNavTarget(item)}`"
                    @click.prevent="navigateFromMobile(resolveNavTarget(item))"
                  >
                    <span>{{ item.title }}</span>
                    <span v-if="item.isBeta" class="nav-badge nav-badge--beta">
                      Beta
                    </span>
                  </a>
                  <button
                    v-else
                    type="button"
                    class="mobile-nav-group__label"
                    :aria-expanded="
                      mobileOpenGroups[item.path] ? 'true' : 'false'
                    "
                    @click="toggleMobileGroup(item)"
                  >
                    <span>{{ item.title }}</span>
                    <span v-if="item.isBeta" class="nav-badge nav-badge--beta">
                      Beta
                    </span>
                  </button>
                  <button
                    v-if="item.children?.length"
                    type="button"
                    class="mobile-nav-group__toggle"
                    :aria-expanded="
                      mobileOpenGroups[item.path] ? 'true' : 'false'
                    "
                    :aria-label="
                      t('common_nav.expand_menu', { name: item.title })
                    "
                    @click="toggleMobileGroup(item)"
                  >
                    <span class="nav-chevron" aria-hidden="true"></span>
                  </button>
                </div>
                <transition name="mobile-children">
                  <div
                    v-if="item.children?.length && mobileOpenGroups[item.path]"
                    class="mobile-nav-children"
                  >
                    <a
                      v-for="child in item.children"
                      :key="`mobile-${item.path}-${resolveNavTarget(child)}`"
                      :href="`#${resolveNavTarget(child)}`"
                      :class="{ 'is-active': isChildActive(child) }"
                      @click.prevent="
                        navigateFromMobile(resolveNavTarget(child))
                      "
                    >
                      {{ child.title }}
                      <span v-if="child.isNew">NEW</span>
                    </a>
                  </div>
                </transition>
              </section>
            </nav>

            <div class="mobile-drawer__divider"></div>

            <section class="mobile-tools">
              <h3>{{ t('common_nav.tools') }}</h3>
              <button
                v-if="trialAccess.allowed"
                type="button"
                class="is-accent"
                @click="navigateFromMobile('/solutions/trial')"
              >
                <span>{{ t('common_nav.trial_cta') }}</span>
                <span aria-hidden="true">→</span>
              </button>
              <button
                v-for="item in helpList"
                :key="'mobile-help-' + item.value"
                type="button"
                @click="openHelpFromMobile(item.value)"
              >
                <span>{{ item.label }}</span>
                <span aria-hidden="true">→</span>
              </button>
              <button
                v-for="setting in settingList"
                :key="setting.value"
                type="button"
                @click="switchSettingFromMobile(setting.value)"
              >
                <span>{{ setting.label }}</span>
                <span aria-hidden="true">→</span>
              </button>
            </section>

            <section class="mobile-language">
              <h3>{{ t('common_nav.language') }}</h3>
              <div class="mobile-language__grid">
                <button
                  v-for="option in languageOptions"
                  :key="option.value"
                  type="button"
                  :class="{ 'is-active': option.value === currentLanguage }"
                  @click="pickLanguageFromMobile(option.value)"
                >
                  {{ option.label }}
                </button>
              </div>
            </section>

            <section class="mobile-account">
              <template v-if="hasUser">
                <account-summary-card />
                <div class="mobile-account__profile">
                  <span class="mobile-account__avatar">
                    {{ mobileAvatarText }}
                  </span>
                  <div>
                    <strong>{{ mobileDisplayName }}</strong>
                    <small>{{ userInfo?.email }}</small>
                  </div>
                </div>
                <h3>{{ t('nav_sidebar.account') }}</h3>
                <button
                  v-for="item in accountNavItems"
                  :key="item.path"
                  type="button"
                  @click="navigateFromMobile(resolveNavTarget(item))"
                >
                  {{ item.title }}
                </button>
                <button
                  type="button"
                  class="is-danger"
                  @click="logoutFromMobile"
                >
                  {{ t('common_nav.logout') }}
                </button>
              </template>
              <template v-else>
                <button type="button" @click="openMobileAuth('login')">
                  {{ t('common_nav.login') }}
                </button>
                <button
                  type="button"
                  class="is-accent"
                  @click="openMobileAuth('register')"
                >
                  {{ t('common_nav.register') }}
                </button>
              </template>
            </section>
          </div>
        </aside>
      </div>
    </transition>
  </div>
</template>

<script lang="ts" setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRouter } from '@/hooks/use-router';
import { switchAppLanguage, useI18n } from '@/intl/i18n';
import { useSystemSettingStore, Language } from '@/store/system-setting';
import { useUserInfoStore } from '@/store/user-info';
import {
  buildSidebarNavItems,
  resolveMenuActiveKey
} from '@/layout/components/app-nav-bar/sidebar-nav';
import type { MenuItem } from '@/layout/components/app-nav-bar/nav-item';
import { filterSidebarNavForChild } from '@/utils/sub-account-nav';
import { BRAND_NAME, BRAND_SITE_URL, BRAND_SLOGAN } from '@/constants/brand';
import { resolveGuestDemoPath } from '@/utils/guest-demo-route';
import { resolveTrialAccess } from '@/utils/trial-access';
import { getStoredAuthToken } from '@/utils/auth-session';
import { HAS_SUPPORT_CHANNEL, SUPPORT_CHANNEL_URL } from '@/constants/brand';
import {
  getCustomPageLeaveGuard,
  isCustomPageEditorPath,
  markCustomPageLeaveConfirmedOnce
} from '@/pages/custom-page/leave-guard';
import AccountSummaryCard from './account-summary-card.vue';
import { openAuthEntry, type AuthEntryMode } from '@/utils/auth-entry';
import { PwcIconLeft } from '@polyv/vue-components';

const router = useRouter();
const { t } = useI18n();
const systemSettingStore = useSystemSettingStore();
const userInfoStore = useUserInfoStore();
const { language: currentLanguage } = storeToRefs(systemSettingStore);
const { userInfo } = storeToRefs(userInfoStore);

const currentPath = ref(router.currentRoute.path);
const currentQuery = ref<Record<string, unknown>>({
  ...router.currentRoute.query
});
const openMenuPath = ref<string | null>(null);
const mobileMenuOpen = ref(false);
const mobileOpenGroups = ref<Record<string, boolean>>({});
const mobileMenuButton = ref<HTMLButtonElement | null>(null);
const mobileCloseButton = ref<HTMLButtonElement | null>(null);

const LANGUAGE_ORDER: Language[] = [
  Language.ZH_CN,
  Language.ZH_TW,
  Language.EN_US,
  Language.ES_ES,
  Language.JA_JP,
  Language.KO_KR
];

const settingList = computed(() => [
  { label: t('common_nav.setting_video'), value: 'video' },
  { label: t('common_nav.setting_host'), value: 'host' },
  { label: t('common_nav.setting_footer'), value: 'footer' }
]);

const helpList = computed(() => {
  const items = [
    { label: t('common_nav.solutions_guide'), value: 'guide' },
    { label: t('common_nav.solutions_acceptance'), value: 'acceptance' },
    { label: t('common_nav.solutions_resources'), value: 'resources' }
  ];
  // 仅在配置了自有支持渠道（VITE_SUPPORT_URL）时出现该入口；
  // 未配置时不再回退到任何第三方厂商页面。
  if (HAS_SUPPORT_CHANNEL) {
    items.push({ label: t('common_nav.contact_support'), value: 'support' });
  }
  return items;
});

async function openHelpFromMobile(value: string) {
  if (value === 'support') {
    mobileMenuOpen.value = false;
    if (HAS_SUPPORT_CHANNEL) {
      window.open(SUPPORT_CHANNEL_URL, '_blank', 'noopener,noreferrer');
    }
    return;
  }
  const target =
    value === 'guide'
      ? '/solutions/qr-guide'
      : value === 'acceptance'
        ? '/solutions/acceptance'
        : '/solutions/resources';
  await navigateFromMobile(target);
}

const languageOptions = computed(() =>
  LANGUAGE_ORDER.map((value) => ({
    value,
    label: t(`common_nav.lang_${value}`)
  }))
);

const hasUser = computed(() =>
  Boolean(userInfo.value?.name || userInfo.value?.email)
);
const mobileDisplayName = computed(
  () => userInfo.value?.name || userInfo.value?.email || BRAND_NAME
);
const mobileAvatarText = computed(() => {
  const name = (userInfo.value?.name || userInfo.value?.email || 'Q').trim();
  return Array.from(name)[0]?.toUpperCase() || 'Q';
});
const trialAccess = computed(() =>
  resolveTrialAccess(userInfo.value?.packageType)
);

const removeAfterEach = router.afterEach((to) => {
  currentPath.value = to.path;
  currentQuery.value = { ...to.query };
  openMenuPath.value = null;
  mobileMenuOpen.value = false;
});

watch(currentLanguage, () => {
  openMenuPath.value = null;
});

watch(mobileMenuOpen, async (open) => {
  document.body.style.overflow = open ? 'hidden' : '';
  if (!open) {
    await nextTick();
    mobileMenuButton.value?.focus();
    return;
  }
  await nextTick();
  mobileCloseButton.value?.focus();
});

onBeforeUnmount(() => {
  removeAfterEach();
  document.body.style.overflow = '';
});

const routeNavItem = computed<MenuItem[]>(() => {
  const accountEntry = filteredNavItems.value.find(
    (item) => item.path === '/account'
  );
  const primaryItems = filteredNavItems.value.filter(
    (item) => item.path !== '/account'
  );
  const items = accountEntry?.children?.length
    ? primaryItems
    : filteredNavItems.value;
  return items;
});

const filteredNavItems = computed(() =>
  filterSidebarNavForChild(buildSidebarNavItems(t), {
    isChild: userInfo.value?.isChild,
    userlevel: userInfo.value?.userlevel
  })
);

const accountNavItems = computed(
  () =>
    filteredNavItems.value.find((item) => item.path === '/account')?.children ??
    []
);

function resolveNavTarget(item: MenuItem): string {
  if (!hasUser.value && !getStoredAuthToken()) {
    const demoPath = resolveGuestDemoPath(item.path, item.query);
    if (demoPath) {
      return demoPath;
    }
  }
  let target = item.path;
  if (item.path === '/account') {
    target = '/secure/account-info';
  } else if (item.path === '/secure') {
    target = '/secure/video';
  } else if (item.path === '/secure/user') {
    target = '/secure/user-list';
  }
  if (!item.query) {
    return target;
  }
  const query = new URLSearchParams(item.query).toString();
  return query ? `${target}?${query}` : target;
}

function pathMatches(path: string): boolean {
  return currentPath.value === path || currentPath.value.startsWith(`${path}/`);
}

function isChildActive(child: MenuItem): boolean {
  if (!hasUser.value) {
    return pathMatches(resolveNavTarget(child));
  }
  if (child.query) {
    if (!pathMatches(child.path)) {
      return false;
    }
    return Object.entries(child.query).every(
      ([key, value]) => String(currentQuery.value[key] ?? '') === value
    );
  }
  if (child.path === '/secure/material') {
    return (
      currentPath.value === child.path &&
      currentQuery.value.view !== 'categories'
    );
  }
  if (child.path === '/secure/custom-page') {
    return (
      currentPath.value === child.path ||
      currentPath.value.startsWith('/secure/custom-page/edit/')
    );
  }
  return pathMatches(child.path);
}

function isNavItemActive(item: MenuItem): boolean {
  if (item.path === '/secure/column-album') {
    return (
      pathMatches('/secure/column-album') ||
      pathMatches('/secure/video-column') ||
      pathMatches('/secure/album')
    );
  }
  if (item.path === '/secure/overview') {
    return (
      currentPath.value === '/' ||
      currentPath.value === '/secure/overview' ||
      currentPath.value === '/secure/statistics'
    );
  }
  if (item.children?.length) {
    return item.children.some(isChildActive);
  }
  return pathMatches(resolveNavTarget(item));
}

function openDropdown(item: MenuItem) {
  if (item.children?.length) {
    openMenuPath.value = item.path;
  }
}

function closeDropdown(item: MenuItem) {
  if (openMenuPath.value === item.path) {
    openMenuPath.value = null;
  }
}

function toggleDropdown(item: MenuItem) {
  openMenuPath.value = openMenuPath.value === item.path ? null : item.path;
}

function toggleMobileGroup(item: MenuItem) {
  mobileOpenGroups.value = {
    ...mobileOpenGroups.value,
    [item.path]: !mobileOpenGroups.value[item.path]
  };
}

function handleFocusOut(event: FocusEvent, item: MenuItem) {
  const group = event.currentTarget as HTMLElement | null;
  const nextTarget = event.relatedTarget as Node | null;
  if (!group || (nextTarget && group.contains(nextTarget))) {
    return;
  }
  closeDropdown(item);
}

async function handleNavPick(target: string) {
  if (!target) {
    return;
  }
  if (target === router.currentRoute.fullPath) {
    const targetPath = target.split('?')[0];
    if (
      targetPath === '/' ||
      targetPath === '/secure/dashboard' ||
      targetPath === '/secure/overview' ||
      targetPath === '/solutions/demo/overview'
    ) {
      window.dispatchEvent(new CustomEvent('overview:refresh'));
    }
    openMenuPath.value = null;
    mobileMenuOpen.value = false;
    return;
  }

  const fromPath = currentPath.value;
  if (isCustomPageEditorPath(fromPath)) {
    const leaveGuard = getCustomPageLeaveGuard();
    if (leaveGuard) {
      const allowed = await leaveGuard();
      if (!allowed) {
        currentPath.value = resolveMenuActiveKey(router.currentRoute.path);
        await nextTick();
        return;
      }
      await nextTick();
      markCustomPageLeaveConfirmedOnce();
    }
  }

  try {
    await router.push(target);
  } catch {
    currentPath.value = resolveMenuActiveKey(router.currentRoute.path);
  }
}

async function navigateFromMobile(target: string) {
  mobileMenuOpen.value = false;
  await nextTick();
  await handleNavPick(target);
}

async function openMobileAuth(mode: AuthEntryMode) {
  mobileMenuOpen.value = false;
  await nextTick();
  openAuthEntry(mode);
}

async function switchSettingFromMobile(value: string) {
  const target =
    value === 'footer'
      ? '/secure/global-setting/footer'
      : value === 'host'
        ? '/secure/global-setting/host'
        : '/secure/global-setting/video';
  await navigateFromMobile(target);
}

async function pickLanguageFromMobile(lang: Language) {
  await switchAppLanguage(lang);
  mobileMenuOpen.value = false;
}

async function logoutFromMobile() {
  mobileMenuOpen.value = false;
  await userInfoStore.logout();
}
</script>

<style scoped lang="scss">
.app-header-nav {
  display: flex;
  flex: 1 1 auto;
  align-items: stretch;
  min-width: 0;
  height: 100%;
}

.official-entry {
  display: inline-flex;
  align-items: center;
  align-self: center;
  flex: 0 0 auto;
  gap: 7px;
  min-height: 36px;
  margin-left: 14px;
  padding: 0 11px 0 9px;
  border: 1px solid rgb(15 118 110 / 14%);
  border-radius: 10px;
  background: rgb(255 255 255 / 62%);
  box-shadow: 0 1px 2px rgb(23 37 84 / 4%);
  color: #64748b;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  backdrop-filter: blur(8px);
  transition:
    color 160ms ease,
    border-color 160ms ease,
    background 160ms ease,
    box-shadow 160ms ease;
}

.official-entry:hover {
  border-color: #99f6e4;
  background: #ffffff;
  box-shadow: 0 4px 12px rgb(15 118 110 / 8%);
  color: #0f766e;
}

.official-entry:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 3px;
}

.official-entry__icon {
  flex: 0 0 auto;
  width: 14px;
  height: 14px;
  opacity: 0.72;
  transition:
    opacity 160ms ease,
    transform 160ms ease;
}

.official-entry:hover .official-entry__icon {
  opacity: 1;
  transform: translateX(-2px);
}

.official-entry__label {
  line-height: 1.3;
}

.brand-entry {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 12px;
  min-width: 236px;
  padding: 0 22px 0 24px;
  color: #172554;
  text-decoration: none;
}

.brand-entry__logo-wrap {
  display: flex;
  align-items: center;
  height: 34px;
}

.brand-entry__logo {
  display: block;
  width: auto;
  height: 27px;
  filter: none;
}

.brand-entry__copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}

.brand-entry__copy strong {
  color: #172554;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.15em;
}

.brand-entry__copy small {
  line-height: 1.4;
  margin-top: 3px;
  overflow: hidden;
  max-width: 150px;
  color: #64748b;
  font-size: 10.5px;
  font-weight: 500;
  letter-spacing: 0.03em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.brand-entry:hover .brand-entry__copy small {
  color: #0f766e;
}

.primary-nav {
  display: flex;
  align-items: stretch;
  min-width: 0;
  margin-left: 10px;
  gap: 2px;

  /* 这里不能用 overflow: auto/hidden：会把绝对定位的下拉面板一起裁掉 */
  overflow: visible;
}

.nav-group {
  position: relative;
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}

.nav-trigger {
  position: relative;
  display: inline-flex;
  align-items: center;
  align-self: center;
  min-height: 40px;
  padding: 0 11px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #172554;
  font-family: inherit;
  font-size: 14px;
  font-weight: 560;
  line-height: 1;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition:
    color 160ms ease,
    background-color 160ms ease;
}

.nav-trigger::after {
  position: absolute;
  right: 16px;
  bottom: -17px;
  left: 16px;
  height: 2px;
  border-radius: 999px;
  background: #c2410c;
  opacity: 0;
  transform: scaleX(0.35);
  transition:
    opacity 160ms ease,
    transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
  content: '';
}

.nav-group:hover .nav-trigger,
.nav-group--open .nav-trigger {
  color: #172554;
  background: #f8fafc;
}

.nav-group--active .nav-trigger {
  color: #172554;
  background: #f8fafc;
}

.nav-group--active .nav-trigger::after {
  opacity: 1;
  transform: scaleX(1);
}

.nav-trigger__label {
  /* 行盒必须高于中文字形墨迹，否则 overflow: hidden 会削掉字顶 */
  line-height: 1.5;
  overflow: hidden;
  max-width: 128px;
  text-overflow: ellipsis;
}

.nav-trigger__caret {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  width: 26px;
  height: 36px;
  margin-left: -7px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #64748b;
  cursor: pointer;
}

.nav-trigger__caret:hover,
.nav-group--open .nav-trigger__caret {
  color: #172554;
  background: #f8fafc;
}

.nav-trigger__caret:focus-visible,
.nav-trigger:focus-visible,
.brand-entry:focus-visible {
  outline: 2px solid #172554;
  outline-offset: 2px;
}

.nav-chevron {
  width: 6px;
  height: 6px;
  border-right: 1.5px solid currentcolor;
  border-bottom: 1.5px solid currentcolor;
  transform: translateY(-2px) rotate(45deg);
  transition: transform 180ms ease;
}

.nav-group--open .nav-chevron,
.mobile-nav-group button[aria-expanded='true'] .nav-chevron {
  transform: translateY(2px) rotate(225deg);
}

.nav-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 18px;
  margin-left: 6px;
  padding: 0 5px;
  border-radius: 5px;
  font-size: 9px;
  font-weight: 750;
  line-height: 1;
  letter-spacing: 0.04em;
}

.nav-badge--beta {
  color: #0f766e;
  background: #f8fafc;
}

.nav-badge--new {
  color: #dc2626;
  background: #f8fafc;
}

.nav-dropdown {
  position: absolute;
  z-index: 50;
  top: calc(100% - 4px);
  left: 4px;
  min-width: 244px;
  padding: 12px;
  border: 1px solid #e7f5f3;
  border-radius: 16px;
  background: rgb(255 255 255 / 98%);
  box-shadow:
    0 22px 60px rgb(23 37 84 / 12%),
    0 3px 12px rgb(23 37 84 / 5%);
  backdrop-filter: blur(20px);
}

.nav-dropdown::before {
  position: absolute;
  top: -7px;
  left: 32px;
  width: 14px;
  height: 14px;
  border-top: 1px solid #e7f5f3;
  border-left: 1px solid #e7f5f3;
  background: #ffffff;
  transform: rotate(45deg);
  content: '';
}

.nav-dropdown__heading {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 3px 8px 10px;
  color: #64748b;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.nav-dropdown__line {
  flex: 1;
  height: 1px;
  background: #f8fafc;
}

.nav-dropdown__item {
  display: flex;
  align-items: center;
  min-height: 43px;
  padding: 0 10px;
  border-radius: 10px;
  color: #172554;
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  transition:
    color 150ms ease,
    background-color 150ms ease;
}

.nav-dropdown__item + .nav-dropdown__item {
  margin-top: 2px;
}

.nav-dropdown__item-label {
  flex: 1;
  min-width: 0;
}

.nav-dropdown__item-arrow {
  margin-left: 16px;
  color: #64748b;
  font-size: 16px;
  opacity: 0;
  transform: translateX(-4px);
  transition:
    opacity 150ms ease,
    transform 150ms ease;
}

.nav-dropdown__item:hover,
.nav-dropdown__item:focus-visible,
.nav-dropdown__item--active {
  color: #172554;
  background: #f8fafc;
  outline: none;
}

.nav-dropdown__item:hover .nav-dropdown__item-arrow,
.nav-dropdown__item:focus-visible .nav-dropdown__item-arrow,
.nav-dropdown__item--active .nav-dropdown__item-arrow {
  opacity: 1;
  transform: translateX(0);
}

.nav-dropdown-enter-active,
.nav-dropdown-leave-active {
  transition:
    opacity 150ms ease,
    transform 190ms cubic-bezier(0.22, 1, 0.36, 1);
}

.nav-dropdown-enter,
.nav-dropdown-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.98);
}

.mobile-menu-toggle {
  display: none;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  flex: 0 0 auto;
  gap: 6px;
  width: 42px;
  height: 42px;
  margin: auto 12px auto 0;
  padding: 0;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #ffffff;
  cursor: pointer;
}

.mobile-auth-entry {
  display: none;
  align-items: center;
  flex: 0 0 auto;
  gap: 5px;
  min-height: 36px;
  margin: auto 8px auto 0;
  padding: 0 12px;
  border: 1px solid #172554;
  border-radius: 999px;
  background: #172554;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
}

.mobile-auth-entry a,
.mobile-auth-entry button {
  padding: 0;
  border: 0;
  background: transparent;
  font: inherit;
  cursor: pointer;
  color: #ffffff;
  text-decoration: none;
  transition: opacity 150ms ease;
}

.mobile-auth-entry a:hover,
.mobile-auth-entry button:hover {
  opacity: 0.72;
}

.mobile-auth-entry span {
  color: rgb(255 255 255 / 38%);
}

.mobile-menu-toggle span {
  width: 16px;
  height: 1.5px;
  border-radius: 999px;
  background: #172554;
  transition: transform 200ms ease;
}

.mobile-menu-toggle--open span:first-child {
  transform: translateY(3.75px) rotate(45deg);
}

.mobile-menu-toggle--open span:last-child {
  transform: translateY(-3.75px) rotate(-45deg);
}

.mobile-drawer-root {
  position: fixed;
  z-index: 300;
  inset: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
}

.mobile-drawer-backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: rgb(17 94 89 / 28%);
  backdrop-filter: blur(5px);
}

.mobile-drawer {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  width: min(88vw, 420px);
  height: 100vh;
  height: 100dvh;
  border-right: 1px solid #f1f5f9;
  background:
    radial-gradient(circle at 85% 0%, rgb(15 118 110 / 10%), transparent 31%),
    #ffffff;
  box-shadow: 20px 0 60px rgb(23 37 84 / 16%);
}

.mobile-drawer__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding: 22px 20px 18px;
  border-bottom: 1px solid #f1f5f9;
}

.mobile-drawer__head div {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.mobile-drawer__head strong {
  color: #172554;
  font-size: 16px;
  line-height: 1.35;
}

.mobile-drawer__head span {
  margin-top: 5px;
  color: #64748b;
  font-size: 11px;
}

.mobile-drawer__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid #f1f5f9;
  border-radius: 10px;
  background: #f8fafc;
  color: #172554;
  font-size: 25px;
  line-height: 1;
  cursor: pointer;
}

.mobile-drawer__close:focus-visible,
.mobile-menu-toggle:focus-visible,
.mobile-nav-group__head a:focus-visible,
.mobile-nav-group__head button:focus-visible,
.mobile-nav-children a:focus-visible,
.mobile-tools a:focus-visible,
.mobile-tools button:focus-visible,
.mobile-language__grid button:focus-visible,
.mobile-account button:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 2px;
}

.mobile-drawer__body {
  flex: 1;
  min-height: 0;
  padding: 10px 20px 34px;
  overflow-y: auto;
}

.mobile-nav-group {
  border-bottom: 1px solid #f1f5f9;
}

.mobile-nav-group__head {
  display: flex;
  align-items: stretch;
}

.mobile-nav-group__head a {
  display: flex;
  align-items: center;
  flex: 1;
  min-height: 50px;
  color: #172554;
  font-size: 15px;
  font-weight: 620;
  text-decoration: none;
}

.mobile-nav-group__label {
  display: flex;
  align-items: center;
  flex: 1;
  min-height: 50px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #172554;
  font-family: inherit;
  font-size: 15px;
  font-weight: 620;
  text-align: left;
  cursor: pointer;
}

.mobile-nav-group.is-active .mobile-nav-group__head > a,
.mobile-nav-group.is-active .mobile-nav-group__label {
  color: #0f766e;
}

.mobile-nav-group__toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #64748b;
  cursor: pointer;
}

.mobile-nav-children {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0 0 12px 14px;
}

.mobile-nav-children a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 40px;
  padding: 0 12px;
  border-radius: 9px;
  color: #475569;
  font-size: 13px;
  text-decoration: none;
}

.mobile-nav-children a:hover,
.mobile-nav-children a.is-active {
  color: #0f766e;
  background: #f1f5f9;
}

.mobile-nav-children a span {
  color: #dc2626;
  font-size: 9px;
  font-weight: 750;
}

.mobile-children-enter-active,
.mobile-children-leave-active {
  transition:
    opacity 160ms ease,
    transform 190ms ease;
}

.mobile-children-enter,
.mobile-children-leave-to {
  opacity: 0;
  transform: translateY(-5px);
}

.mobile-drawer__divider {
  height: 18px;
}

.mobile-tools,
.mobile-language,
.mobile-account {
  padding: 18px 0;
  border-bottom: 1px solid #f1f5f9;
}

.mobile-tools h3,
.mobile-language h3 {
  margin: 0 0 10px;
  color: #64748b;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.mobile-tools a,
.mobile-tools button,
.mobile-account > button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 42px;
  padding: 0 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #172554;
  font-family: inherit;
  font-size: 13px;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}

.mobile-tools a:hover,
.mobile-tools button:hover,
.mobile-account > button:hover {
  background: #f8fafc;
}

.mobile-tools .is-accent,
.mobile-account .is-accent {
  color: #0f766e;
}

.mobile-account .is-danger {
  color: #dc2626;
}

.mobile-language__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.mobile-language__grid button {
  min-height: 38px;
  padding: 0 10px;
  border: 1px solid #f1f5f9;
  border-radius: 9px;
  background: #f8fafc;
  color: #475569;
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
}

.mobile-language__grid button.is-active {
  border-color: #14b8a6;
  background: #f1f5f9;
  color: #0f766e;
}

.mobile-account__profile {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
  padding: 0 9px 10px;
}

.mobile-account__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: linear-gradient(135deg, #0f766e, #0d9488);
  color: #ffffff;
  font-size: 14px;
  font-weight: 750;
}

.mobile-account__profile div {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.mobile-account__profile strong {
  overflow: hidden;
  color: #172554;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mobile-account__profile small {
  overflow: hidden;
  margin-top: 3px;
  color: #64748b;
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mobile-drawer-enter-active,
.mobile-drawer-leave-active {
  transition: opacity 220ms ease;
}

.mobile-drawer-enter-active .mobile-drawer,
.mobile-drawer-leave-active .mobile-drawer {
  transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
}

.mobile-drawer-enter,
.mobile-drawer-leave-to {
  opacity: 0;
}

.mobile-drawer-enter .mobile-drawer,
.mobile-drawer-leave-to .mobile-drawer {
  transform: translateX(-100%);
}

@media (width <= 1540px) {
  .brand-entry {
    min-width: 196px;
    padding-right: 14px;
    padding-left: 20px;
  }

  .brand-entry__copy small {
    display: none;
  }

  .nav-trigger {
    padding-right: 9px;
    padding-left: 9px;
    font-size: 13.5px;
  }

  .nav-trigger__label {
    max-width: 112px;
  }
}

@media (width <= 1400px) {
  /* 把标语宽度让给导航，常见笔记本尺寸下可完整显示全部入口 */
  .brand-entry__copy small {
    display: none;
  }

  .brand-entry {
    min-width: 150px;
  }

  /* 收紧一级项内边距：8 项可省出约 48px，避免与右侧工具区重叠 */
  .nav-trigger {
    padding-right: 6px;
    padding-left: 6px;
  }

  .nav-trigger__label {
    max-width: 96px;
  }
}

@media (width <= 1180px) {
  .mobile-auth-entry {
    display: inline-flex;
  }
}

@media (width <= 720px) {
  .official-entry {
    min-height: 34px;
    margin-left: 10px;
    padding: 0 9px;
    font-size: 12px;
  }

  .brand-entry {
    min-width: 0;
    padding-left: 14px;
  }

  .brand-entry__logo {
    height: 24px;
  }

  .brand-entry__copy small {
    display: none;
  }

  .brand-entry__copy strong {
    font-size: 10px;
  }

  .mobile-menu-toggle {
    margin-right: 10px;
  }

  .mobile-auth-entry {
    min-height: 34px;
    margin-right: 7px;
    padding: 0 10px;
    font-size: 11px;
  }
}

@media (width <= 760px) {
  .mobile-menu-toggle {
    display: inline-flex;
    margin-left: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .nav-trigger,
  .nav-trigger::after,
  .nav-chevron,
  .nav-dropdown__item,
  .nav-dropdown__item-arrow,
  .nav-dropdown-enter-active,
  .nav-dropdown-leave-active,
  .mobile-drawer-enter-active,
  .mobile-drawer-enter-active .mobile-drawer,
  .mobile-drawer-leave-active,
  .mobile-drawer-leave-active .mobile-drawer {
    transition: none;
  }
}
</style>
