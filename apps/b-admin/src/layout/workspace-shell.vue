<template>
  <div
    class="app-container"
    :class="{ 'app-container--sidebar-collapsed': mainSidebar }"
  >
    <header class="app-header">
      <app-header-nav />
      <top-nav-sidebar />
    </header>
    <div class="app-workspace">
      <aside class="app-sidebar-shell">
        <app-sidebar-nav
          :collapsed="mainSidebar"
          @toggle="toggleMainSidebar"
        />
      </aside>
      <div class="app-content-shell">
        <slot />
      </div>
    </div>
    <auth-entry-modal />
  </div>
</template>

<script lang="ts" setup>
import AppHeaderNav from './components/app-header-nav.vue';
import TopNavSidebar from './components/top-nav-bar.vue';
import AppSidebarNav from './components/app-sidebar-nav.vue';
import AuthEntryModal from '@/pages/home/auth-entry-modal.vue';
import { onBeforeUnmount, onMounted, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useUserInfoStore } from '@/store/user-info';
import { useCustomDomainStore } from '@/store/custom-domain';
import { useSystemSettingStore } from '@/store/system-setting';
import { ynToBool } from '@/utils/yn-to-bool';
import { useStoredAuthToken } from '@/hooks/use-stored-auth-token';

const userInfoStore = useUserInfoStore();
const authToken = useStoredAuthToken();
const systemSettingStore = useSystemSettingStore();
const { mainSidebar } = storeToRefs(systemSettingStore);
const narrowScreen = window.matchMedia(
  '(min-width: 761px) and (max-width: 1180px)'
);

function toggleMainSidebar() {
  systemSettingStore.toggleMainSidebar();
}

function syncSidebarForViewport() {
  mainSidebar.value = narrowScreen.matches;
}

onMounted(() => {
  syncSidebarForViewport();
  narrowScreen.addEventListener('change', syncSidebarForViewport);
});

watch(
  authToken,
  async (token, previousToken) => {
    if (previousToken !== undefined) userInfoStore.clearUserInfo();
    if (!token) return;
    try {
      await userInfoStore.getUserInfo();
    } catch {
      // 访客状态保留登录/注册入口，由登录入口承接身份恢复。
    }
    if (
      authToken.value === token &&
      userInfoStore.userInfo &&
      !ynToBool(userInfoStore.userInfo.isChild)
    ) {
      void useCustomDomainStore().ensureLoaded().catch(() => {
        // 自定义域名信息失败不影响主界面与导航。
      });
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  narrowScreen.removeEventListener('change', syncSidebarForViewport);
});
</script>

<style lang="scss">
.app-container {
  --app-sidebar-width: 236px;

  height: 100vh;
  width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  background: #F8FAFC;

  .app-header {
    position: relative;
    z-index: 90;
    display: flex;
    flex: 0 0 72px;
    align-items: stretch;
    width: 100%;
    min-width: 0;
    height: 72px;
    border-bottom: 1px solid rgb(17 94 89 / 7%);
    background:
      linear-gradient(90deg, rgb(255 255 255 / 98%), rgb(231 245 243 / 96%));
    box-shadow: 0 1px 0 rgb(17 94 89 / 3%);
    backdrop-filter: blur(16px);
  }

  &.app-container--sidebar-collapsed {
    --app-sidebar-width: 76px;
  }
}

.app-workspace {
  display: flex;
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.app-sidebar-shell {
  flex: 0 0 var(--app-sidebar-width);
  width: var(--app-sidebar-width);
  min-width: 0;
  height: 100%;
  overflow: hidden;
  transition:
    width 220ms cubic-bezier(0.22, 1, 0.36, 1),
    flex-basis 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.app-content-shell {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

@media (width <= 1180px) {
  .app-container .app-header {
    flex-basis: 64px;
    height: 64px;
  }

  .app-container {
    --app-sidebar-width: 216px;
  }

  .app-container.app-container--sidebar-collapsed {
    --app-sidebar-width: 72px;
  }
}

@media (width <= 760px) {
  .app-container {
    height: 100dvh;
  }

  .app-sidebar-shell {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .app-sidebar-shell {
    transition: none;
  }
}
</style>
