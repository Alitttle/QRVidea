<template>
  <div class="app-nav-bar" :style="sidebarWidthStyle">
    <div class="logo-container">
      <logo-view
        :collapse="mainSidebar"
        :logo="BRAND_LOGO_URL"
        :title="BRAND_NAME"
      />
    </div>
    <!-- Vue 2.7 下组件库用 value + input，勿用 model-value / update:modelValue，否则选菜单不会触发跳转 -->
    <PwcMenu
      :key="menuRenderKey"
      :value="menuActiveKey"
      class="sidebar"
      mode="vertical"
      effect="dark"
      background="rgb(17, 94, 89)"
      :collapsed="mainSidebar"
      force-expand
      @click.capture="expandSidebarIfCollapsed"
      @input="handleMenuPick"
    >
      <template v-for="item in routeNavItem">
        <PwcSubMenu
          v-if="item.children && item.children.length > 0"
          :key="`group-${item.path}`"
          v-bind="navIconProps(item.icon)"
          :title="item.title"
          :class="{
            'menu-item-new': item.isNew,
            'menu-item-beta': item.isBeta
          }"
        >
          <PwcMenuItem
            v-for="child in item.children"
            :key="`${item.path}-${child.path}-${child.title}`"
            v-bind="navIconProps(child.icon)"
            :index="child.path"
            :title="child.title"
            :class="{
              'menu-item-new': child.isNew,
              'menu-item-beta': child.isBeta
            }"
          />
        </PwcSubMenu>
        <PwcMenuItem
          v-else
          :key="`item-${item.path}`"
          v-bind="navIconProps(item.icon)"
          :index="item.path"
          :title="item.title"
          :class="{
            'menu-item-new': item.isNew,
            'menu-item-beta': item.isBeta
          }"
        />
      </template>
    </PwcMenu>
  </div>
</template>

<script lang="ts" setup>
import {
  ref,
  computed,
  watch,
  nextTick,
  onBeforeUnmount,
  type Component
} from 'vue';
import LogoView from './logo-view.vue';
import { useRouter } from '@/hooks/use-router';
import {
  PwcMenu,
  PwcSubMenu,
  PwcMenuItem,
  PwcIconStatistics,
  PwcIconStatisticsFilled,
  PwcIconApplication,
  PwcIconUser,
  PwcIconUserFilled,
  PwcIconPlatform,
  PwcIconPlatformFilled,
  PwcIconIdCard,
  PwcIconIdCardFilled
} from '@polyv/vue-components';
import type { MenuItem } from './nav-item';
import { buildSidebarNavItems, resolveMenuActiveKey } from './sidebar-nav';
import { useSystemSettingStore } from '@/store/system-setting';
import { useUserInfoStore } from '@/store/user-info';
import { storeToRefs } from 'pinia';
import { BRAND_LOGO_URL, BRAND_NAME } from '@/constants/brand';
import {
  getCustomPageLeaveGuard,
  isCustomPageEditorPath,
  markCustomPageLeaveConfirmedOnce
} from '@/pages/custom-page/leave-guard';
import { useI18n } from '@/intl/i18n';
import { MAIN_SIDEBAR_WIDTH_PX } from '@/layout/sidebar-layout';
import { useDeployInfoStore } from '@/store/deploy-info';
import { filterSidebarNavForChild } from '@/utils/sub-account-nav';

const systemSettingStore = useSystemSettingStore();
const userInfoStore = useUserInfoStore();
const deployInfoStore = useDeployInfoStore();
const { t } = useI18n();
const { mainSidebar, language } = storeToRefs(systemSettingStore);
const { billingEnabled } = storeToRefs(deployInfoStore);
const { userInfo } = storeToRefs(userInfoStore);

const sidebarWidthStyle = {
  '--main-sidebar-width': `${MAIN_SIDEBAR_WIDTH_PX}px`
};

const router = useRouter();

function currentRoutePath() {
  return router.currentRoute.path;
}

/** 仅由 router.afterEach 写入；edit 映射到管理项，避免无高亮 */
const menuActiveKey = ref(resolveMenuActiveKey(currentRoutePath()));
/** 路由变化时递增，强制 PwcMenu 重挂载，避免内部选中态与 model 不同步 */
const menuRenderKey = ref(0);
let lastMenuSyncedPath = currentRoutePath();

/** 与路由同步：afterEach 在每次成功导航后执行，比 watch($route) 更可靠 */
const removeAfterEach = router.afterEach((to) => {
  menuActiveKey.value = resolveMenuActiveKey(to.path);
  if (to.path !== lastMenuSyncedPath) {
    lastMenuSyncedPath = to.path;
    menuRenderKey.value += 1;
  }
});
onBeforeUnmount(() => {
  removeAfterEach();
});

watch(language, () => {
  menuRenderKey.value += 1;
});

const NAV_ICON_MAP: Record<
  string,
  { icon: Component; activeIcon?: Component }
> = {
  statistics: {
    icon: PwcIconStatistics,
    activeIcon: PwcIconStatisticsFilled
  },
  application: { icon: PwcIconApplication },
  user: { icon: PwcIconUser, activeIcon: PwcIconUserFilled },
  platform: { icon: PwcIconPlatform, activeIcon: PwcIconPlatformFilled },
  'id-card': { icon: PwcIconIdCard, activeIcon: PwcIconIdCardFilled }
};

function navIconProps(name: string) {
  if (!name) {
    return {};
  }
  return NAV_ICON_MAP[name] ?? {};
}

async function handleMenuPick(next: string | unknown) {
  if (typeof next !== 'string' || !next) {
    return;
  }

  const target = next;
  const fromPath = currentRoutePath();
  if (target === fromPath) {
    return;
  }

  if (isCustomPageEditorPath(fromPath)) {
    const leaveGuard = getCustomPageLeaveGuard();
    if (leaveGuard) {
      const allowed = await leaveGuard();
      if (!allowed) {
        menuActiveKey.value = resolveMenuActiveKey(currentRoutePath());
        menuRenderKey.value += 1;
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
    menuActiveKey.value = resolveMenuActiveKey(currentRoutePath());
    menuRenderKey.value += 1;
  }
}

function expandSidebarIfCollapsed() {
  if (mainSidebar.value) {
    mainSidebar.value = false;
  }
}

function withoutUpgradeNav(items: MenuItem[]): MenuItem[] {
  return items
    .map((item) => {
      if (item.path === '/secure/upgrade') {
        return null;
      }
      if (!item.children?.length) {
        return item;
      }
      const children = item.children.filter(
        (child) => child.path !== '/secure/upgrade'
      );
      if (!children.length) {
        return null;
      }
      return { ...item, children };
    })
    .filter((item): item is MenuItem => item !== null);
}

const routeNavItem = computed<MenuItem[]>(() => {
  const items = buildSidebarNavItems(t);
  const gated = billingEnabled.value ? items : withoutUpgradeNav(items);
  return filterSidebarNavForChild(gated, {
    isChild: userInfo.value?.isChild,
    userlevel: userInfo.value?.userlevel
  });
});
</script>

<style lang="scss" scoped>
:deep(.pwc-menu__body) {
  max-width: 100%;
  /* 覆盖组件库 display:none；默认隐藏，hover 显示 */
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: block;
    width: 0;
    height: 0;
  }

  &:hover {
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, 0.28) transparent;

    &::-webkit-scrollbar {
      width: 6px;
    }

    &::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.28);
      border-radius: 3px;
    }

    &::-webkit-scrollbar-track {
      background: transparent;
    }
  }
}

.app-nav-bar {
  height: 100%;
  background: rgb(17, 94, 89);
  display: flex;
  flex-direction: column;

  .logo-container {
    display: flex;
    justify-content: center;
    align-items: stretch;
    height: 60px;
    background: rgb(17, 94, 89);
  }

  .logo-container > :deep(.sidebar-logo-container) {
    flex: 1;
    min-height: 0;
  }

  :deep(.sidebar.pwc-menu) {
    flex: 1;
    min-height: 0;
    width: var(--main-sidebar-width);
  }

  // 西语等较长文案：覆盖组件库单行省略，允许多行换行
  :deep(.pwc-menu-item__title),
  :deep(.pwc-sub-menu__title) {
    flex: 1;
    min-width: 0;
    white-space: normal;
    overflow: visible;
    text-overflow: unset;
    word-break: break-word;
    line-height: 1.35;
  }

  :deep(.pwc-menu-item__content),
  :deep(.pwc-sub-menu__content) {
    height: auto;
    min-height: var(--pwc-menu-item-height, 40px);
    align-items: flex-start;
    padding-top: 10px;
    padding-bottom: 10px;
  }

  :deep(.pwc-menu-item__icon),
  :deep(.pwc-sub-menu__icon) {
    margin-top: 2px;
  }

  :deep(.pwc-menu-item__icon) {
    font-size: 20px;
  }

  // 新功能标签样式
  :deep(.menu-item-new) {
    .pwc-menu-item__content {
      position: relative;
      padding-right: 40px;
    }

    .pwc-menu-item__content::after {
      content: 'New';
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      display: inline-block;
      padding: 2px 0;
      font-size: 11px;
      line-height: 1;
      color: red;
      border-radius: 2px;
      font-weight: 500;
      white-space: nowrap;
    }
  }

  // Beta：仅打在自身标题上，避免 SubMenu 的 menu-item-beta 渗到子项
  :deep(.pwc-menu-item.menu-item-beta > .pwc-menu-item__content),
  :deep(
    .pwc-sub-menu.menu-item-beta > .pwc-sub-menu__wrap > .pwc-sub-menu__content
  ) {
    position: relative;
    padding-right: 52px;
  }

  :deep(.pwc-menu-item.menu-item-beta > .pwc-menu-item__content::after),
  :deep(
    .pwc-sub-menu.menu-item-beta
      > .pwc-sub-menu__wrap
      > .pwc-sub-menu__content::after
  ) {
    content: 'Beta';
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
    display: inline-block;
    padding: 2px 6px;
    font-size: 10px;
    line-height: 1;
    color: #FFFFFF;
    background: linear-gradient(135deg, #0F766E 0%, #0d9488 100%);
    border-radius: 4px;
    font-weight: 500;
    white-space: nowrap;
  }

  :deep(
    .pwc-menu.is-collapsed
      .pwc-menu-item.menu-item-beta
      > .pwc-menu-item__content
  ),
  :deep(
    .pwc-menu.is-collapsed
      .pwc-sub-menu.menu-item-beta
      > .pwc-sub-menu__wrap
      > .pwc-sub-menu__content
  ) {
    padding-right: 0;
  }

  :deep(
    .pwc-menu.is-collapsed
      .pwc-menu-item.menu-item-beta
      > .pwc-menu-item__content::after
  ),
  :deep(
    .pwc-menu.is-collapsed
      .pwc-sub-menu.menu-item-beta
      > .pwc-sub-menu__wrap
      > .pwc-sub-menu__content::after
  ) {
    display: none;
  }

  :deep(.pwc-menu.is-collapsed .menu-item-new) {
    .pwc-menu-item__content {
      padding-right: 0;
    }

    .pwc-menu-item__content::after {
      display: none;
    }
  }
}
</style>
