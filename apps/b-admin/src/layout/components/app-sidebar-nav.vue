<template>
  <aside
    class="app-sidebar-nav"
    :class="{ 'app-sidebar-nav--collapsed': collapsed }"
  >
    <header class="app-sidebar-nav__head">
      <router-link
        class="app-sidebar-nav__brand"
        to="/secure/dashboard"
        :aria-label="t('nav_sidebar.dashboard')"
      >
        <span class="app-sidebar-nav__brand-mark" aria-hidden="true">Q</span>
        <span class="app-sidebar-nav__brand-copy">
          <strong>QRVeo</strong>
          <small>{{ t('common_nav.main_navigation') }}</small>
        </span>
      </router-link>
      <button
        type="button"
        class="app-sidebar-nav__collapse"
        :aria-label="
          collapsed
            ? t('common_nav.expand_sidebar')
            : t('common_nav.collapse_sidebar')
        "
        :aria-expanded="collapsed ? 'false' : 'true'"
        @click="emit('toggle')"
      >
        <span aria-hidden="true">{{ collapsed ? '»' : '«' }}</span>
      </button>
    </header>

    <nav
      class="app-sidebar-nav__menu"
      :aria-label="t('common_nav.main_navigation')"
    >
      <section
        v-for="(item, itemIndex) in routeNavItem"
        :key="item.path"
        class="app-sidebar-nav__group"
        :class="{ 'is-active': isNavItemActive(item) }"
      >
        <button
          v-if="item.children?.length"
          type="button"
          class="app-sidebar-nav__item"
          :class="{ 'is-current': isNavItemActive(item) }"
          :title="collapsed ? item.title : undefined"
          :aria-expanded="openGroups[item.path] ? 'true' : 'false'"
          :aria-controls="`sidebar-menu-${itemIndex}`"
          @click="toggleGroup(item)"
        >
          <span class="app-sidebar-nav__icon" aria-hidden="true">
            <component :is="iconFor(item.icon)" />
          </span>
          <span class="app-sidebar-nav__label">{{ item.title }}</span>
          <span v-if="item.isBeta" class="app-sidebar-nav__badge">Beta</span>
          <span class="app-sidebar-nav__chevron" aria-hidden="true"></span>
        </button>

        <a
          v-else
          class="app-sidebar-nav__item"
          :class="{ 'is-current': isNavItemActive(item) }"
          :href="`#${resolveNavTarget(item)}`"
          :title="collapsed ? item.title : undefined"
          :aria-current="isNavItemActive(item) ? 'page' : undefined"
          @click.prevent="handleNavPick(resolveNavTarget(item))"
        >
          <span class="app-sidebar-nav__icon" aria-hidden="true">
            <component :is="iconFor(item.icon)" />
          </span>
          <span class="app-sidebar-nav__label">{{ item.title }}</span>
        </a>

        <transition name="sidebar-children">
          <div
            v-if="!collapsed && item.children?.length && openGroups[item.path]"
            :id="`sidebar-menu-${itemIndex}`"
            class="app-sidebar-nav__children"
          >
            <a
              v-for="child in item.children"
              :key="`${item.path}-${resolveNavTarget(child)}`"
              class="app-sidebar-nav__child"
              :class="{ 'is-current': isChildActive(child) }"
              :href="`#${resolveNavTarget(child)}`"
              :aria-current="isChildActive(child) ? 'page' : undefined"
              @click.prevent="handleNavPick(resolveNavTarget(child))"
            >
              <span
                class="app-sidebar-nav__child-dot"
                aria-hidden="true"
              ></span>
              <span>{{ child.title }}</span>
              <span v-if="child.isNew" class="app-sidebar-nav__new">New</span>
            </a>
          </div>
        </transition>
      </section>
    </nav>
    <account-summary-card
      v-if="hasUser"
      :collapsed="collapsed"
      @request-expand="emit('toggle')"
    />
  </aside>
</template>

<script lang="ts" setup>
import { computed, nextTick, onBeforeUnmount, ref, type Component } from 'vue';
import { storeToRefs } from 'pinia';
import {
  PwcIconApplication,
  PwcIconChartGraph,
  PwcIconGrid,
  PwcIconHome,
  PwcIconIdCard,
  PwcIconImage,
  PwcIconLayout,
  PwcIconPeoples,
  PwcIconPlatform,
  PwcIconUser,
  PwcIconVideo
} from '@polyv/vue-components';
import { useRouter } from '@/hooks/use-router';
import { useI18n } from '@/intl/i18n';
import { useUserInfoStore } from '@/store/user-info';
import { getStoredAuthToken } from '@/utils/auth-session';
import { resolveGuestDemoPath } from '@/utils/guest-demo-route';
import { filterSidebarNavForChild } from '@/utils/sub-account-nav';
import { buildSidebarNavItems } from '@/layout/components/app-nav-bar/sidebar-nav';
import type { MenuItem } from '@/layout/components/app-nav-bar/nav-item';
import AccountSummaryCard from './account-summary-card.vue';

const props = defineProps<{
  collapsed: boolean;
}>();

const emit = defineEmits<{
  (event: 'toggle'): void;
}>();

const router = useRouter();
const { t } = useI18n();
const userInfoStore = useUserInfoStore();
const { userInfo } = storeToRefs(userInfoStore);

const currentPath = ref(router.currentRoute.path);
const currentQuery = ref<Record<string, unknown>>({
  ...router.currentRoute.query
});
const openGroups = ref<Record<string, boolean>>({});

const ICONS: Record<string, Component> = {
  home: PwcIconHome,
  statistics: PwcIconChartGraph,
  layout: PwcIconLayout,
  video: PwcIconVideo,
  grid: PwcIconGrid,
  peoples: PwcIconPeoples,
  user: PwcIconUser,
  image: PwcIconImage,
  application: PwcIconApplication,
  platform: PwcIconPlatform,
  'id-card': PwcIconIdCard
};

const filteredNavItems = computed(() =>
  filterSidebarNavForChild(buildSidebarNavItems(t), {
    isChild: userInfo.value?.isChild,
    userlevel: userInfo.value?.userlevel
  })
);

const routeNavItem = computed<MenuItem[]>(() =>
  filteredNavItems.value.filter((item) => item.path !== '/account')
);

const hasUser = computed(() =>
  Boolean(userInfo.value?.name || userInfo.value?.email)
);

function iconFor(name: string): Component {
  return ICONS[name] || PwcIconApplication;
}

function resolveNavTarget(item: MenuItem): string {
  if (!hasUser.value && !getStoredAuthToken()) {
    const demoPath = resolveGuestDemoPath(item.path, item.query);
    if (demoPath) {
      return demoPath;
    }
  }

  let target = item.path;
  if (item.path === '/secure') {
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

function syncOpenGroups() {
  const activeGroup = routeNavItem.value.find(
    (item) => item.children?.length && isNavItemActive(item)
  );
  openGroups.value = activeGroup ? { [activeGroup.path]: true } : {};
}

async function toggleGroup(item: MenuItem) {
  if (props.collapsed) {
    emit('toggle');
    await nextTick();
    openGroups.value = { [item.path]: true };
    return;
  }
  openGroups.value = openGroups.value[item.path] ? {} : { [item.path]: true };
}

async function handleNavPick(target: string) {
  if (!target) {
    return;
  }
  openGroups.value = {};
  if (target === router.currentRoute.fullPath) {
    window.dispatchEvent(new CustomEvent('overview:refresh'));
    return;
  }
  await router.push(target).catch(() => undefined);
  syncOpenGroups();
}

const removeAfterEach = router.afterEach((to) => {
  currentPath.value = to.path;
  currentQuery.value = { ...to.query };
  syncOpenGroups();
});

syncOpenGroups();

onBeforeUnmount(() => {
  removeAfterEach();
});
</script>

<style scoped lang="scss">
.app-sidebar-nav {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  border-right: 1px solid rgb(15 118 110 / 11%);
  background:
    radial-gradient(circle at 0% 0%, rgb(20 184 166 / 9%), transparent 34%),
    #fbfcfa;
  color: #172554;
}

.app-sidebar-nav__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: 0 0 60px;
  gap: 8px;
  padding: 0 10px 0 14px;
  border-bottom: 1px solid rgb(15 118 110 / 9%);
}

.app-sidebar-nav__brand {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 10px;
  color: #172554;
  text-decoration: none;
}

.app-sidebar-nav__brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: #0f766e;
  box-shadow: 0 8px 20px rgb(15 118 110 / 18%);
  color: #ffffff;
  font-size: 15px;
  font-weight: 800;
}

.app-sidebar-nav__brand-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}

.app-sidebar-nav__brand-copy strong {
  font-size: 14px;
  font-weight: 760;
  letter-spacing: 0.04em;
}

.app-sidebar-nav__brand-copy small {
  overflow: hidden;
  margin-top: 3px;
  color: #64748b;
  font-size: 9px;
  font-weight: 650;
  letter-spacing: 0.1em;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.app-sidebar-nav__collapse {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  background: #ffffff;
  color: #475569;
  font-family: inherit;
  font-size: 15px;
  cursor: pointer;
  transition:
    color 150ms ease,
    border-color 150ms ease,
    background-color 150ms ease;
}

.app-sidebar-nav__collapse:hover {
  border-color: #99f6e4;
  background: #f0fdfa;
  color: #0f766e;
}

.app-sidebar-nav__menu {
  flex: 1;
  min-height: 0;
  padding: 14px 10px 24px;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgb(15 118 110 / 18%) transparent;
}

.app-sidebar-nav__group + .app-sidebar-nav__group {
  margin-top: 3px;
}

.app-sidebar-nav__item {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 46px;
  gap: 11px;
  padding: 0 12px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: #334155;
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 570;
  line-height: 1.3;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition:
    color 150ms ease,
    background-color 150ms ease,
    transform 150ms ease;
}

.app-sidebar-nav__item:hover {
  background: #f1f8f6;
  color: #0f766e;
}

.app-sidebar-nav__item.is-current {
  background: #e7f5f3;
  color: #0f766e;
  font-weight: 700;
}

.app-sidebar-nav__item.is-current::before {
  position: absolute;
  top: 11px;
  bottom: 11px;
  left: 0;
  width: 3px;
  border-radius: 0 999px 999px 0;
  background: #0f766e;
  content: '';
}

.app-sidebar-nav__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 22px;
  height: 22px;
  color: #64748b;
  font-size: 18px;
}

.app-sidebar-nav__item:hover .app-sidebar-nav__icon,
.app-sidebar-nav__item.is-current .app-sidebar-nav__icon {
  color: #0f766e;
}

.app-sidebar-nav__icon :deep(svg) {
  width: 18px;
  height: 18px;
}

.app-sidebar-nav__label {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.app-sidebar-nav__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  min-height: 18px;
  padding: 0 5px;
  border-radius: 5px;
  background: #ffffff;
  color: #0f766e;
  font-size: 9px;
  font-weight: 750;
}

.app-sidebar-nav__chevron {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  margin-left: 2px;
  border-right: 1.5px solid currentcolor;
  border-bottom: 1.5px solid currentcolor;
  transform: rotate(45deg);
  transition: transform 180ms ease;
}

.app-sidebar-nav__item[aria-expanded='true'] .app-sidebar-nav__chevron {
  transform: rotate(225deg);
}

.app-sidebar-nav__children {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 3px 0 5px 18px;
  padding: 3px 0 3px 14px;
  border-left: 1px solid #dcebe7;
}

.app-sidebar-nav__child {
  display: flex;
  align-items: center;
  min-height: 38px;
  gap: 8px;
  padding: 0 9px;
  border-radius: 9px;
  color: #64748b;
  font-size: 12.5px;
  font-weight: 500;
  text-decoration: none;
  transition:
    color 150ms ease,
    background-color 150ms ease;
}

.app-sidebar-nav__child:hover,
.app-sidebar-nav__child.is-current {
  background: #f1f8f6;
  color: #0f766e;
}

.app-sidebar-nav__child.is-current {
  font-weight: 650;
}

.app-sidebar-nav__child-dot {
  flex: 0 0 auto;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: currentcolor;
  opacity: 0.55;
}

.app-sidebar-nav__new {
  margin-left: auto;
  color: #dc2626;
  font-size: 8px;
  font-weight: 760;
  text-transform: uppercase;
}

.app-sidebar-nav--collapsed .app-sidebar-nav__head {
  justify-content: center;
  padding: 0;
}

.app-sidebar-nav--collapsed .app-sidebar-nav__brand {
  display: none;
}

.app-sidebar-nav--collapsed .app-sidebar-nav__menu {
  padding-right: 8px;
  padding-left: 8px;
}

.app-sidebar-nav--collapsed .app-sidebar-nav__item {
  justify-content: center;
  min-height: 48px;
  padding: 0;
}

.app-sidebar-nav--collapsed .app-sidebar-nav__label,
.app-sidebar-nav--collapsed .app-sidebar-nav__badge,
.app-sidebar-nav--collapsed .app-sidebar-nav__chevron {
  display: none;
}

.app-sidebar-nav--collapsed .app-sidebar-nav__icon {
  width: 28px;
  height: 28px;
  font-size: 20px;
}

.app-sidebar-nav__item:focus-visible,
.app-sidebar-nav__child:focus-visible,
.app-sidebar-nav__collapse:focus-visible,
.app-sidebar-nav__brand:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 2px;
}

.sidebar-children-enter-active,
.sidebar-children-leave-active {
  transition:
    opacity 150ms ease,
    transform 180ms ease;
}

.sidebar-children-enter,
.sidebar-children-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (prefers-reduced-motion: reduce) {
  .app-sidebar-nav__item,
  .app-sidebar-nav__collapse,
  .app-sidebar-nav__chevron,
  .sidebar-children-enter-active,
  .sidebar-children-leave-active {
    transition: none;
  }
}
</style>
