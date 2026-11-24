<template>
  <div class="sidebar-logo-container" :class="{ collapse: collapse }">
    <span
      class="sidebar-logo-hit"
      role="button"
      tabindex="0"
      :aria-label="t(collapse ? 'common_nav.expand_sidebar' : 'common_nav.collapse_sidebar')"
      @click.stop="handleCollapseClick"
      @keydown.enter.prevent="handleCollapseClick"
      @keydown.space.prevent="handleCollapseClick"
    >
      <plv-icon
        class="sidebar-logo"
        :icon="collapse ? 'uncollapse' : 'collapse'"
      />
    </span>
    <transition name="sidebar-logo-fade">
      <router-link
        v-if="!collapse"
        key="expand"
        class="sidebar-brand-link"
        to="/secure/video"
      >
        <img v-if="logo" :src="logo + '#mark'" class="sidebar-brand-mark" alt="" />
        <span class="sidebar-brand-wordmark">{{ title || 'QRVidea' }}</span>
      </router-link>
    </transition>
  </div>
</template>

<script lang="ts" setup>
import { Icon as PlvIcon } from '@polyv/polyv-ui/lib-admin';
import { useSystemSettingStore } from '@/store/system-setting';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

const systemSettingStore = useSystemSettingStore();
defineProps({
  title: String,
  logo: String,
  collapse: Boolean
});

const handleCollapseClick = () => {
  systemSettingStore.toggleMainSidebar();
};
</script>
<style scoped lang="scss">
.sidebar-logo-fade-enter-active {
  transition: all 0.3s;
}

.sidebar-logo-fade-enter,
.sidebar-logo-fade-leave-to {
  opacity: 0;
}

.sidebar-logo-container {
  --sidebar-bg: rgb(23, 37, 84);

  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 10px;
  width: 100%;
  height: 100%;
  min-height: 56px;
  padding: 0 12px 0 10px;
  overflow: hidden;
  background-color: var(--sidebar-bg);
  border-bottom: 1px solid rgb(255 255 255 / 8%);

  .sidebar-logo-hit {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    margin: 0;
    border-radius: 6px;
    cursor: pointer;
    user-select: none;
  }

  .sidebar-logo-hit:hover {
    background: rgb(255 255 255 / 12%);
  }

  .sidebar-logo {
    color: #FFFFFF;
    font-size: 18px;
    line-height: 1;
    pointer-events: none;
  }

  .sidebar-logo::before {
    display: block;
    line-height: 1;
    transform: translateY(0.5px);
  }

  .sidebar-brand-link {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    flex: 1;
    min-width: 0;
    line-height: 1;
    text-decoration: none;
    border-radius: 6px;
    padding: 4px 6px 4px 2px;
    margin: 0 -6px 0 -2px;
    transition: background-color 0.15s ease;
  }

  .sidebar-brand-link:hover {
    background: rgb(255 255 255 / 6%);
  }

  .sidebar-brand-mark {
    display: block;
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    object-fit: contain;
    background: #fff;
    border-radius: 4px;
  }

  .sidebar-brand-wordmark {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: #FFFFFF;
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.2;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &.collapse {
    justify-content: center;
    padding: 0 4px;
  }
}
</style>
