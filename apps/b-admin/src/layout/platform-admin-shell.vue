<template>
  <div class="platform-shell" @keydown.esc="closeMobile">
    <aside id="platform-sidebar" class="platform-sidebar" :class="{ 'is-open': mobileOpen }">
      <header class="platform-sidebar__brand">
        <span class="platform-sidebar__mark">Q</span>
        <div>
          <strong>QRVidea Platform</strong>
          <small>内容治理中心</small>
        </div>
      </header>

      <nav class="platform-sidebar__nav" aria-label="平台超管导航">
        <section
          v-for="group in navGroups"
          :key="group.title"
          class="platform-sidebar__group"
        >
          <h3>{{ group.title }}</h3>
          <router-link
            v-for="item in group.items"
            :key="item.path"
            :to="item.path"
            @click.native="closeMobile"
          >
            <span class="platform-nav-icon">{{ item.code }}</span>
            <span>{{ item.label }}</span>
            <span v-if="item.badge" class="platform-nav-pill">
              {{ item.badge }}
            </span>
          </router-link>
        </section>
      </nav>

      <div class="platform-sidebar__spacer"></div>

      <div class="platform-sidebar__footer">
        <section class="platform-sidebar__account">
          <span class="platform-admin-avatar">{{ avatarText }}</span>
          <div class="platform-sidebar__account-copy">
            <strong>{{ adminName }}</strong>
            <small>平台超级管理员</small>
          </div>
          <span class="platform-sidebar__status" title="在线"></span>
        </section>

        <div class="platform-sidebar__actions">
          <a :href="BRAND_SITE_URL">返回官网</a>
          <button
            type="button"
            class="is-logout"
            :disabled="loggingOut"
            @click="logout"
          >
            {{ loggingOut ? '正在退出…' : '退出超管' }}
          </button>
        </div>
      </div>
    </aside>

    <button
      v-if="mobileOpen"
      type="button"
      class="platform-shell__backdrop"
      aria-label="关闭菜单"
      @click="mobileOpen = false"
    ></button>

    <section class="platform-main">
      <header class="platform-topbar">
        <button
          type="button"
          class="platform-topbar__menu"
          aria-label="打开菜单"
          aria-controls="platform-sidebar"
          :aria-expanded="String(mobileOpen)"
          @click="mobileOpen = true"
        >
          <span></span><span></span>
        </button>
        <div>
          <span class="platform-topbar__eyebrow">PLATFORM ADMINISTRATION</span>
          <strong>{{ ($route.meta || {}).titleKey || '平台管理' }}</strong>
        </div>
        <span class="platform-topbar__security">独立超管会话</span>
      </header>

      <main class="platform-content">
        <router-view />
      </main>
    </section>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useRouter } from '@/hooks/use-router';
import { logoutSuperAdmin } from '@/apis/super-admin';
import {
  clearSuperAdminSession,
  getSuperAdminName
} from '@/utils/super-admin-auth';
import { BRAND_SITE_URL } from '@/constants/brand';
import '@/styles/platform-admin-shared.scss';

const router = useRouter();
const mobileOpen = ref(false);
const loggingOut = ref(false);
const adminName = computed(() => getSuperAdminName() || '平台管理员');
const avatarText = computed(
  () => Array.from(adminName.value.trim())[0]?.toUpperCase() || 'A'
);
const navGroups = [
  {
    title: '平台',
    items: [{ code: '01', label: '平台概览', path: '/platform-admin/dashboard' }]
  },
  {
    title: '客户运营',
    items: [
      { code: '02', label: '账号管理', path: '/platform-admin/accounts' },
    ]
  },
  {
    title: '内容治理',
    items: [
      {
        code: '04',
        label: '内容审核',
        path: '/platform-admin/video-review',
        badge: '治理'
      },
      { code: '05', label: '内容资产', path: '/platform-admin/assets' },
      { code: '06', label: '内容管理', path: '/platform-admin/content' },
      { code: '07', label: '风险与告警', path: '/platform-admin/risk' },
      { code: '08', label: '审核日志', path: '/platform-admin/audit-log' }
    ]
  },
  {
    title: '用户数据',
    items: [{ code: '09', label: '观众管理', path: '/platform-admin/viewers' }]
  }
];

function closeMobile() {
  mobileOpen.value = false;
}

async function logout() {
  if (loggingOut.value) return;
  loggingOut.value = true;
  try {
    await logoutSuperAdmin();
  } catch {
    clearSuperAdminSession();
  } finally {
    loggingOut.value = false;
    await router.replace('/platform-admin/login');
  }
}
</script>

<style scoped lang="scss">
.platform-shell {
  display: flex;
  width: 100%;
  min-height: 100vh;
  overflow: hidden;
  background: #f1f8f6;
}

.platform-sidebar {
  position: relative;
  z-index: 80;
  display: flex;
  width: 250px;
  height: 100vh;
  max-height: 100vh;
  min-height: 100vh;
  flex: 0 0 250px;
  flex-direction: column;
  padding: 22px 14px 18px;
  box-sizing: border-box;
  background:
    radial-gradient(circle at 0 0, rgb(255 255 255 / 58%), transparent 34%),
    linear-gradient(180deg, #eefaf6, #dcefe9);
  border-right: 1px solid #cfe7e1;
  color: #214f4a;
  overflow: hidden;
}

.platform-sidebar__brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 4px 9px 24px;
}

.platform-sidebar__mark {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: 12px;
  background: linear-gradient(145deg, #2dd4bf, #0f766e);
  box-shadow: 0 9px 22px rgb(20 184 166 / 24%);
  font-size: 17px;
  font-weight: 800;
}

.platform-sidebar__brand div {
  display: grid;
  gap: 3px;
}

.platform-sidebar__brand strong {
  color: #164e49;
  font-size: 14px;
  font-weight: 680;
}

.platform-sidebar__brand small {
  color: #648d86;
  font-size: 9px;
  letter-spacing: 0.08em;
}

.platform-sidebar__nav {
  display: grid;
  flex: 1 1 auto;
  min-height: 0;
  gap: 12px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgb(15 118 110 / 24%) transparent;
}

.platform-sidebar__group {
  display: grid;
  gap: 4px;
}

.platform-sidebar__group h3 {
  margin: 0 10px 3px;
  color: #688f88;
  font-size: 8px;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.platform-sidebar__nav a {
  display: flex;
  min-height: 46px;
  align-items: center;
  gap: 10px;
  padding: 0 11px;
  border: 1px solid rgb(15 118 110 / 10%);
  border-radius: 12px;
  background: rgb(255 255 255 / 48%);
  color: #315e58;
  font-size: 12px;
  font-weight: 560;
  text-decoration: none;
  transition:
    background-color 150ms ease,
    color 150ms ease,
    border-color 150ms ease;
}

.platform-sidebar__nav a:hover {
  border-color: rgb(20 184 166 / 28%);
  background: rgb(255 255 255 / 82%);
  color: #0f5e58;
}

.platform-sidebar__nav a.router-link-active {
  border-color: #0f8f82;
  background: linear-gradient(105deg, #0f766e, #0d8c80);
  box-shadow:
    inset 3px 0 0 #ccfbf1,
    0 9px 20px rgb(15 118 110 / 18%);
  color: #ffffff;
}

.platform-nav-icon {
  display: grid;
  width: 26px;
  height: 26px;
  place-items: center;
  border-radius: 8px;
  border: 1px solid rgb(15 118 110 / 12%);
  background: rgb(204 251 241 / 62%);
  color: #0f766e;
  font-size: 8px;
  font-weight: 760;
}

.platform-sidebar__nav a.router-link-active .platform-nav-icon {
  border-color: rgb(255 255 255 / 22%);
  background: rgb(255 255 255 / 16%);
  color: #ffffff;
}

.platform-nav-pill {
  margin-left: auto;
  padding: 3px 6px;
  border-radius: 999px;
  background: #c2410c;
  color: #fff;
  font-size: 8px;
}

.platform-sidebar__spacer {
  display: none;
}

.platform-sidebar__footer {
  display: grid;
  flex: 0 0 auto;
  gap: 8px;
  margin-top: 12px;
}

.platform-sidebar__account {
  display: flex;
  min-height: 68px;
  align-items: center;
  gap: 10px;
  padding: 10px 11px;
  border: 1px solid #cfe6e1;
  border-radius: 15px;
  background: rgb(255 255 255 / 78%);
  box-shadow:
    0 8px 20px rgb(15 118 110 / 7%),
    inset 0 1px 0 #ffffff;
  box-sizing: border-box;
}

.platform-admin-avatar {
  display: grid;
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid #b9ece3;
  border-radius: 11px;
  background: #d9f8f1;
  color: #0f766e;
  font-size: 15px;
  font-weight: 800;
}

.platform-sidebar__account-copy {
  display: grid;
  min-width: 0;
  flex: 1;
  gap: 3px;
}

.platform-sidebar__account strong {
  overflow: hidden;
  color: #173f3b;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.platform-sidebar__account small {
  overflow: hidden;
  color: #63877f;
  font-size: 9.5px;
  font-weight: 540;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.platform-sidebar__status {
  width: 8px;
  height: 8px;
  flex: 0 0 auto;
  border: 2px solid #effbf7;
  border-radius: 50%;
  background: #14b8a6;
  box-shadow: 0 0 0 3px rgb(20 184 166 / 10%);
}

.platform-sidebar__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.platform-sidebar__actions a,
.platform-sidebar__actions button {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  justify-content: center;
  padding: 0 8px;
  border: 1px solid #c4ddd8;
  border-radius: 11px;
  box-sizing: border-box;
  background: rgb(255 255 255 / 86%);
  color: #285a54;
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 650;
  letter-spacing: 0.015em;
  line-height: 1.2;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    border-color 150ms ease,
    color 150ms ease,
    transform 150ms ease;
}

.platform-sidebar__actions button {
  grid-column: auto;
}

.platform-sidebar__actions button.is-logout {
  border-color: #c8dbd6;
  background: #edf6f3;
  color: #5c7b75;
}

.platform-sidebar__actions a:hover,
.platform-sidebar__actions button:hover:not(:disabled) {
  border-color: #14b8a6;
  background: #ffffff;
  color: #0f766e;
  transform: translateY(-1px);
}

.platform-sidebar__actions button:disabled {
  cursor: wait;
  opacity: 0.66;
}

.platform-main {
  display: flex;
  min-width: 0;
  min-height: 100vh;
  flex: 1;
  flex-direction: column;
}

.platform-topbar {
  display: flex;
  min-height: 74px;
  align-items: center;
  gap: 14px;
  padding: 0 26px;
  border-bottom: 1px solid rgb(15 118 110 / 8%);
  background: rgb(255 255 255 / 82%);
  backdrop-filter: blur(18px);
}

.platform-topbar > div {
  display: grid;
  gap: 4px;
}

.platform-topbar__eyebrow {
  color: #0f766e;
  font-size: 8.5px;
  font-weight: 740;
  letter-spacing: 0.13em;
}

.platform-topbar strong {
  color: #172554;
  font-size: 17px;
  font-weight: 680;
}

.platform-topbar__security {
  margin-left: auto;
  padding: 6px 9px;
  border: 1px solid #ccfbf1;
  border-radius: 999px;
  background: #f0fdfa;
  color: #0f766e;
  font-size: 9px;
}

.platform-topbar__menu {
  display: none;
  width: 38px;
  height: 38px;
  place-items: center;
  border: 1px solid #dcebe7;
  border-radius: 10px;
  background: #fff;
}

.platform-topbar__menu span {
  display: block;
  width: 16px;
  height: 1.5px;
  margin: 3px auto;
  background: #172554;
}

.platform-content {
  flex: 1;
  min-width: 0;
  padding: 24px 26px 34px;
  box-sizing: border-box;
  overflow: auto;
}

.platform-shell__backdrop {
  display: none;
}

@media (width <= 860px) {
  .platform-sidebar {
    position: fixed;
    top: 0;
    bottom: 0;
    left: 0;
    height: 100dvh;
    min-height: 100dvh;
    max-height: 100dvh;
    transform: translateX(-100%);
    transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .platform-sidebar.is-open {
    transform: translateX(0);
  }

  .platform-shell__backdrop {
    position: fixed;
    z-index: 70;
    inset: 0;
    display: block;
    border: 0;
    background: rgb(15 23 42 / 34%);
    backdrop-filter: blur(2px);
  }

  .platform-topbar__menu {
    display: block;
    width: 44px;
    height: 44px;
  }

  .platform-topbar {
    min-height: 64px;
    padding: 0 16px;
  }

  .platform-content {
    padding: 16px 14px 28px;
  }
}

@media (width <= 520px) {
  .platform-topbar__security {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .platform-sidebar,
  .platform-sidebar__nav a {
    transition: none;
  }
}
</style>
