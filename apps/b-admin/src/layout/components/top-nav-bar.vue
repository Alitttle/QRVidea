<template>
  <div class="top-nav-bar">
    <div class="tools">
      <router-link
        v-if="trialAccess.allowed"
        class="tool-link tool-link--trial"
        to="/solutions/trial"
      >
        {{ t('common_nav.trial_cta') }}
      </router-link>

      <div
        class="dropdown-box tool-group"
        :class="{ 'tool-group--open': openMenu === 'designHelp' }"
        @mouseenter="openMenuFromPointer('designHelp')"
        @mouseleave="scheduleCloseMenu('designHelp')"
        @focusout="handleGroupFocusOut($event, 'designHelp')"
        @keydown.esc="openMenu = ''"
      >
        <button
          type="button"
          class="tool-trigger"
          :aria-label="t('common_nav.design_help')"
          aria-haspopup="menu"
          :aria-expanded="openMenu === 'designHelp'"
          @click.stop="toggleMenu('designHelp')"
        >
          <span>{{ t('common_nav.design_help') }}</span>
          <span class="tool-chevron" aria-hidden="true"></span>
        </button>
        <transition name="tool-dropdown">
          <div
            v-if="openMenu === 'designHelp'"
            class="tool-dropdown tool-dropdown--design-help"
            role="menu"
          >
            <section v-if="hasUser" class="tool-dropdown__section">
              <div class="tool-dropdown__heading">
                <span>{{ t('common_nav.design_settings') }}</span>
                <span class="tool-dropdown__line" aria-hidden="true"></span>
              </div>
              <button
                v-for="item in settingList"
                :key="item.value"
                type="button"
                class="tool-dropdown__item"
                role="menuitem"
                @click="pickSetting(item.value)"
              >
                <span class="tool-dropdown__item-label">{{ item.label }}</span>
                <span class="tool-dropdown__item-arrow" aria-hidden="true">→</span>
              </button>
            </section>
            <section
              class="tool-dropdown__section"
              :class="{ 'tool-dropdown__section--help': hasUser }"
            >
              <div class="tool-dropdown__heading">
                <span>{{ t('common_nav.help_center') }}</span>
                <span class="tool-dropdown__line" aria-hidden="true"></span>
              </div>
              <button
                v-for="item in helpList"
                :key="item.value"
                type="button"
                class="tool-dropdown__item"
                role="menuitem"
                @click="pickHelp(item.value)"
              >
                <span class="tool-dropdown__item-label">{{ item.label }}</span>
                <span class="tool-dropdown__item-arrow" aria-hidden="true">→</span>
              </button>
            </section>
          </div>
        </transition>
      </div>

      <div
        class="dropdown-box tool-group"
        :class="{ 'tool-group--open': openMenu === 'language' }"
        @mouseenter="openMenuFromPointer('language')"
        @mouseleave="scheduleCloseMenu('language')"
        @focusout="handleGroupFocusOut($event, 'language')"
        @keydown.esc="openMenu = ''"
      >
        <button
          type="button"
          class="tool-trigger"
          :aria-label="t('common_nav.language')"
          aria-haspopup="menu"
          :aria-expanded="openMenu === 'language'"
          @click.stop="toggleMenu('language')"
        >
          <span>{{ t('common_nav.language') }}</span>
          <span class="tool-chevron" aria-hidden="true"></span>
        </button>
        <transition name="tool-dropdown">
          <div
            v-if="openMenu === 'language'"
            class="tool-dropdown"
            role="menu"
          >
            <div class="tool-dropdown__heading">
              <span>{{ t('common_nav.language') }}</span>
              <span class="tool-dropdown__line" aria-hidden="true"></span>
            </div>
            <button
              v-for="item in languageOptions"
              :key="item.value"
              type="button"
              class="tool-dropdown__item"
              :class="{
                'tool-dropdown__item--current': item.value === currentLanguage
              }"
              role="menuitem"
              :aria-current="item.value === currentLanguage ? 'true' : undefined"
              @click="pickLanguage(item.value)"
            >
              <span class="tool-dropdown__item-label">{{ item.label }}</span>
              <span
                v-if="item.value === currentLanguage"
                class="tool-dropdown__item-check"
                aria-hidden="true"
              >
                ✓
              </span>
            </button>
          </div>
        </transition>
      </div>

      <div v-if="!hasUser" class="guest-actions">
        <button
          type="button"
          class="guest-link"
          @click="openBackendAuth('login')"
        >
          {{ t('common_nav.login') }}
        </button>
        <span class="guest-actions__divider" aria-hidden="true">/</span>
        <button
          type="button"
          class="guest-link guest-link--register"
          @click="openBackendAuth('register')"
        >
          {{ t('common_nav.register') }}
        </button>
      </div>

      <div
        v-else
        class="dropdown-box tool-group dropdown-box--user"
        :class="{ 'tool-group--open': openMenu === 'user' }"
        @mouseenter="openMenuFromPointer('user')"
        @mouseleave="scheduleCloseMenu('user')"
        @focusout="handleGroupFocusOut($event, 'user')"
        @keydown.esc="openMenu = ''"
      >
        <button
          type="button"
          class="user-trigger"
          :aria-label="t('common_nav.user_menu')"
          aria-haspopup="menu"
          :aria-expanded="openMenu === 'user'"
          @click.stop="toggleMenu('user')"
        >
          <span class="user-avatar" aria-hidden="true">
            {{ avatarText }}
          </span>
          <span class="user-copy">
            <strong>{{ userDisplayName }}</strong>
            <small>{{ showUser }}</small>
          </span>
          <span class="tool-chevron" aria-hidden="true"></span>
        </button>
        <transition name="tool-dropdown">
          <div
            v-if="openMenu === 'user'"
            class="tool-dropdown user-dropdown"
            role="menu"
          >
            <button
              v-for="item in userOptions"
              :key="item.value"
              type="button"
              class="tool-dropdown__item"
              :class="{
                'tool-dropdown__item--plan': item.value === '/solutions/plans'
              }"
              role="menuitem"
              @click="switchUser(item.value)"
            >
              <span class="tool-dropdown__item-label">{{ item.label }}</span>
              <span class="tool-dropdown__item-arrow" aria-hidden="true">→</span>
            </button>
          </div>
        </transition>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useUserInfoStore } from '@/store/user-info';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import router from '@/router';
import { switchAppLanguage, useI18n } from '@/intl/i18n';
import { useSystemSettingStore, Language } from '@/store/system-setting';
import { resolveTrialAccess } from '@/utils/trial-access';
import { getStoredAuthToken } from '@/utils/auth-session';
import { HAS_SUPPORT_CHANNEL, SUPPORT_CHANNEL_URL } from '@/constants/brand';
import { buildSidebarNavItems } from './app-nav-bar/sidebar-nav';
import { filterSidebarNavForChild } from '@/utils/sub-account-nav';
import { openAuthEntry, type AuthEntryMode } from '@/utils/auth-entry';

const userInfoStore = useUserInfoStore();
const systemSetting = useSystemSettingStore();
const { language: currentLanguage } = storeToRefs(systemSetting);
const { userInfo } = storeToRefs(userInfoStore);
const { t } = useI18n();

const showUser = computed(() => userInfo.value?.email || '');
const userDisplayName = computed(
  () => userInfo.value?.name || showUser.value || 'QRVidea'
);
const hasUser = computed(() => Boolean(showUser.value || userInfo.value?.name));
const avatarText = computed(() => {
  const name = (userInfo.value?.name || showUser.value || 'Q').trim();
  return Array.from(name)[0]?.toUpperCase() || 'Q';
});

// 试用入口只对专业版（或未开通更高档位）可见，其它档位不展示
const trialAccess = computed(() => resolveTrialAccess(userInfo.value?.packageType));

const LANGUAGE_ORDER: Language[] = [
  Language.ES_ES,
  Language.ZH_CN,
  Language.ZH_TW,
  Language.EN_US,
  Language.KO_KR,
  Language.JA_JP
];

type ToolMenuName = '' | 'designHelp' | 'language' | 'user';

/**
 * 右侧工具下拉：与主导航 .nav-dropdown 使用同一套面板实现，
 * 移出即关闭，并且同一时刻只允许一个面板展开（避免互相遮挡）。
 */
const openMenu = ref<ToolMenuName>('');
const menuOpenedByHover = ref(false);
let closeMenuTimer: ReturnType<typeof setTimeout> | null = null;

const clearCloseMenuTimer = () => {
  if (!closeMenuTimer) return;
  clearTimeout(closeMenuTimer);
  closeMenuTimer = null;
};

const closeMenu = (name: ToolMenuName) => {
  clearCloseMenuTimer();
  if (openMenu.value === name) {
    openMenu.value = '';
    menuOpenedByHover.value = false;
  }
};

const openMenuFromPointer = (name: ToolMenuName) => {
  clearCloseMenuTimer();
  if (openMenu.value === name) return;
  openMenu.value = name;
  menuOpenedByHover.value = true;
};

const scheduleCloseMenu = (name: ToolMenuName) => {
  clearCloseMenuTimer();
  closeMenuTimer = setTimeout(() => {
    closeMenu(name);
  }, 180);
};

const toggleMenu = (name: ToolMenuName) => {
  clearCloseMenuTimer();
  if (openMenu.value === name && !menuOpenedByHover.value) {
    openMenu.value = '';
    menuOpenedByHover.value = false;
    return;
  }
  openMenu.value = name;
  menuOpenedByHover.value = false;
};

const handleGroupFocusOut = (event: FocusEvent, name: ToolMenuName) => {
  const group = event.currentTarget as HTMLElement | null;
  const nextTarget = event.relatedTarget as Node | null;
  if (!group || (nextTarget && group.contains(nextTarget))) {
    return;
  }
  closeMenu(name);
};

const settingList = computed(() => [
  { label: t('common_nav.setting_video'), value: 'video' },
  { label: t('common_nav.setting_host'), value: 'host' },
  { label: t('common_nav.setting_footer'), value: 'footer' }
]);

const helpList = computed(() => {
  const items = [
    { label: t('common_nav.solutions_guide'), value: 'guide' },
    { label: t('common_nav.solutions_acceptance'), value: 'acceptance' },
    { label: t('common_nav.solutions_resources'), value: 'resources' },
  ];
  // 仅在配置了自有支持渠道（VITE_SUPPORT_URL）时出现该入口；
  // 未配置时不再回退到任何第三方厂商页面。
  if (HAS_SUPPORT_CHANNEL) {
    items.push({ label: t('common_nav.contact_support'), value: 'support' });
  }
  return items;
});

const openHelp = (value: string) => {
  switch (value) {
    case 'guide':
      router.push('/solutions/qr-guide');
      break;
    case 'acceptance':
      router.push('/solutions/acceptance');
      break;
    case 'resources':
      router.push('/solutions/resources');
      break;
    case 'support':
      if (HAS_SUPPORT_CHANNEL) {
        window.open(SUPPORT_CHANNEL_URL, '_blank', 'noopener,noreferrer');
      }
      break;
    default:
      break;
  }
};

const languageOptions = computed(() =>
  LANGUAGE_ORDER.map((value) => ({
    value,
    label: t(`common_nav.lang_${value}`)
  }))
);

async function onPickLanguage(lang: Language) {
  await switchAppLanguage(lang);
}

const switchSetting = (value: string) => {
  switch (value) {
    case 'footer':
      router.push('/secure/global-setting/footer');
      break;
    case 'host':
      router.push('/secure/global-setting/host');
      break;
    case 'video':
      router.push('/secure/global-setting/video');
      break;
    default:
      break;
  }
};

const accountNavItems = computed(() => {
  const items = filterSidebarNavForChild(buildSidebarNavItems(t), {
    isChild: userInfo.value?.isChild,
    userlevel: userInfo.value?.userlevel
  });
  return items.find((item) => item.path === '/account')?.children ?? [];
});

const userOptions = computed(() => [
  ...accountNavItems.value.map((item) => ({
    label: item.title,
    value: item.path
  })),
  { label: t('common_nav.logout'), value: 'logout' }
]);

const switchUser = (value: string) => {
  closeMenu('user');
  if (value === 'logout') {
    userInfoStore.logout();
    return;
  }
  router.push(value);
};

const openBackendAuth = (mode: AuthEntryMode) => {
  closeMenu('user');
  openAuthEntry(mode);
};

const pickSetting = (value: string) => {
  closeMenu('designHelp');
  switchSetting(value);
};

const pickHelp = (value: string) => {
  closeMenu('designHelp');
  openHelp(value);
};

const pickLanguage = (value: Language) => {
  closeMenu('language');
  void onPickLanguage(value);
};

onMounted(async () => {
  if (!getStoredAuthToken()) {
    return;
  }
  try {
    await userInfoStore.getUserInfo();
  } catch {
    // 访客状态保留登录/注册入口，不阻断页面挂载。
  }
});

const handleDocumentPointerDown = (event: PointerEvent) => {
  if (!openMenu.value) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest('.dropdown-box')) return;
  openMenu.value = '';
  menuOpenedByHover.value = false;
  clearCloseMenuTimer();
};

onMounted(() => {
  document.addEventListener('pointerdown', handleDocumentPointerDown, true);
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleDocumentPointerDown, true);
  clearCloseMenuTimer();
});
</script>

<style lang="scss" scoped>
.top-nav-bar {
  position: relative;
  z-index: 20;
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  height: 100%;
  padding: 0 22px 0 8px;
}

.tools {
  display: flex;
  align-items: center;
  gap: 3px;
  height: 100%;
}

.tool-link,
.tool-trigger,
.user-trigger,
.guest-link {
  color: #172554;
  font-family: inherit;
  font-size: 13px;
  font-weight: 520;
  text-decoration: none;
}

.tool-link {
  display: inline-flex;
  align-items: center;
  height: 38px;
  padding: 0 11px;
  border-radius: 9px;
  white-space: nowrap;
  transition:
    color 150ms ease,
    background-color 150ms ease;
}

.tool-link:hover {
  color: #172554;
  background: #F8FAFC;
}

.tool-link--vip {
  color: #DC2626;
}

.tool-link--trial {
  border: 1px solid #C2410C;
  background: #C2410C;
  color: #FFFFFF;
  font-weight: 620;
}

.tool-link--trial:hover {
  border-color: #9A3412;
  background: #9A3412;
  color: #FFFFFF;
}

.vip-dot {
  width: 6px;
  height: 6px;
  margin-right: 7px;
  border-radius: 50%;
  background: #DC2626;
  box-shadow: 0 0 0 3px #F1F5F9;
}

.dropdown-box {
  display: flex;
  align-items: center;
  height: 100%;
}

.tool-trigger,
.user-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  padding: 0 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  cursor: pointer;
  white-space: nowrap;
  transition:
    color 150ms ease,
    background-color 150ms ease;
}

.tool-trigger:hover,
.user-trigger:hover,
.tool-trigger:focus-visible,
.user-trigger:focus-visible {
  color: #172554;
  background: #F8FAFC;
  outline: none;
}

.tool-chevron {
  width: 5px;
  height: 5px;
  margin-left: 8px;
  border-right: 1.5px solid currentcolor;
  border-bottom: 1.5px solid currentcolor;
  opacity: 0.65;
  transform: translateY(-2px) rotate(45deg);
}

.lang-option {
  display: inline-flex;
  align-items: center;
  min-width: 98px;
}

.lang-option--current {
  color: #0F766E;
  font-weight: 650;
}

.guest-actions {
  display: flex;
  align-items: center;
  height: 38px;
  margin-left: 6px;
  padding: 0 12px;
  border: 1px solid #C2410C;
  border-radius: 999px;
  background: #C2410C;
  color: #FFFFFF;
}

.guest-link {
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  color: #FFFFFF;
  transition: color 150ms ease;
}

.guest-link:hover,
.guest-link--register {
  color: #FFFFFF;
}

.guest-actions__divider {
  margin: 0 7px;
  color: rgb(255 255 255 / 42%);
}

.dropdown-box--user {
  margin-left: 8px;
  padding-left: 9px;
  border-left: 1px solid #F1F5F9;
}

.user-dropdown {
  top: calc(100% - 2px);
  right: 0;
  min-width: 218px;
}

.user-dropdown .tool-dropdown__item--plan {
  background: #f3f6f2;
  color: #064e3b;
  font-weight: 600;
}

.user-dropdown .tool-dropdown__item--plan:hover,
.user-dropdown .tool-dropdown__item--plan:focus-visible {
  background: #e8eee9;
  color: #064e3b;
}

.user-trigger {
  justify-content: flex-start;
  height: 48px;
  padding: 0 8px 0 4px;
}

.user-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  border: 2px solid #FFFFFF;
  border-radius: 11px;
  background:
    linear-gradient(145deg, rgb(255 255 255 / 18%), transparent 50%),
    linear-gradient(135deg, #115E59, #0F766E);
  box-shadow:
    0 0 0 1px #F1F5F9,
    0 5px 14px rgb(17 94 89 / 18%);
  color: #FFFFFF;
  font-size: 13px;
  font-weight: 750;
  line-height: 1;
}

.user-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  max-width: 136px;
  margin-left: 10px;
  line-height: 1.45;
  text-align: left;
}

.user-copy strong,
.user-copy small {
  overflow: hidden;
  max-width: 100%;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-copy strong {
  color: #172554;
  font-size: 12.5px;
  font-weight: 650;
}

.user-copy small {
  margin-top: 3px;
  color: #64748B;
  font-size: 10.5px;
  font-weight: 450;
}

/* 右侧工具下拉面板：与主导航 .nav-dropdown 同一套视觉语言（圆角、描边、阴影、小箭头、条目 hover） */
.tool-group {
  position: relative;
}

.tool-group--open .tool-trigger {
  color: #172554;
  background: #F8FAFC;
}

.tool-group--open .tool-chevron {
  transform: translateY(2px) rotate(225deg);
}

.tool-dropdown {
  position: absolute;
  z-index: 50;
  top: calc(100% - 4px);
  right: 4px;
  min-width: 216px;
  padding: 12px;
  border: 1px solid #E7F5F3;
  border-radius: 16px;
  background: rgb(255 255 255 / 98%);
  box-shadow:
    0 22px 60px rgb(23 37 84 / 12%),
    0 3px 12px rgb(23 37 84 / 5%);
  backdrop-filter: blur(20px);
}

.tool-dropdown--design-help {
  min-width: 248px;
}

.tool-dropdown__section--help {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid #E2E8F0;
}

.tool-dropdown::before {
  position: absolute;
  top: -7px;
  right: 26px;
  width: 14px;
  height: 14px;
  border-top: 1px solid #E7F5F3;
  border-left: 1px solid #E7F5F3;
  background: #FFFFFF;
  transform: rotate(45deg);
  content: '';
}

.tool-dropdown__heading {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 3px 8px 10px;
  color: #64748B;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.tool-dropdown__line {
  flex: 1;
  height: 1px;
  background: #F8FAFC;
}

.tool-dropdown__item {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 43px;
  padding: 0 10px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: #172554;
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition:
    color 150ms ease,
    background-color 150ms ease;
}

.tool-dropdown__item + .tool-dropdown__item {
  margin-top: 2px;
}

.tool-dropdown__item-label {
  flex: 1;
  min-width: 0;
}

.tool-dropdown__item-arrow {
  margin-left: 16px;
  color: #64748B;
  font-size: 16px;
  opacity: 0;
  transform: translateX(-4px);
  transition:
    opacity 150ms ease,
    transform 150ms ease;
}

.tool-dropdown__item-check {
  margin-left: 12px;
  color: #0F766E;
  font-size: 13px;
  font-weight: 700;
}

.tool-dropdown__item:hover,
.tool-dropdown__item:focus-visible {
  color: #172554;
  background: #F8FAFC;
  outline: none;
}

.tool-dropdown__item:hover .tool-dropdown__item-arrow,
.tool-dropdown__item:focus-visible .tool-dropdown__item-arrow {
  opacity: 1;
  transform: translateX(0);
}

.tool-dropdown__item--current {
  color: #0F766E;
  font-weight: 650;
}

.tool-dropdown__item--current:hover,
.tool-dropdown__item--current:focus-visible {
  color: #0F766E;
}

.tool-dropdown-enter-active,
.tool-dropdown-leave-active {
  transition:
    opacity 150ms ease,
    transform 190ms cubic-bezier(0.22, 1, 0.36, 1);
}

.tool-dropdown-enter-from,
.tool-dropdown-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.98);
}

:deep(.plv-dropdown-menu) {
  min-width: 156px;
  padding: 6px;
  border: 1px solid #F1F5F9;
  border-radius: 12px;
  background: #FFFFFF;
  box-shadow: 0 16px 38px rgb(23 37 84 / 11%);
  color: #172554;
}

:deep(.plv-dropdown-menu .plv-dropdown-item) {
  border-radius: 7px;
}

@media (width <= 1440px) {
  .top-nav-bar {
    padding-right: 16px;
  }

  .tool-link,
  .tool-trigger {
    padding-right: 8px;
    padding-left: 8px;
  }

  .user-copy {
    display: none;
  }
}

@media (width <= 1280px) {
  .top-nav-bar {
    padding-right: 12px;
  }

  .tools {
    gap: 0;
  }

  .tool-link--vip {
    display: none;
  }

  .dropdown-box--user {
    margin-left: 2px;
    padding-left: 5px;
  }
}

@media (width <= 1180px) {
  .top-nav-bar {
    padding-right: 4px;
    padding-left: 0;
  }

  .tool-link:not(.tool-link--trial),
  .dropdown-box:not(.dropdown-box--user),
  .guest-actions {
    display: none;
  }

  .dropdown-box--user {
    border-left: 0;
  }
}

@media (width <= 720px) {
  .user-trigger {
    padding: 0 2px;
  }

  .user-avatar {
    width: 32px;
    height: 32px;
    border-radius: 10px;
  }

  .user-trigger .tool-chevron {
    display: none;
  }

  .tool-link--trial {
    height: 34px;
    padding: 0 8px;
    font-size: 10.5px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tool-link,
  .tool-trigger,
  .user-trigger,
  .guest-link,
  .tool-dropdown__item,
  .tool-dropdown__item-arrow,
  .tool-dropdown-enter-active,
  .tool-dropdown-leave-active {
    transition: none;
  }
}
</style>
