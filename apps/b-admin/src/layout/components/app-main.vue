<template>
  <section class="app-main" :class="{ 'app-main--home': isHomePage }">
    <div
      v-if="showBackLink && !isHomePage && !currentMeta.hideHomeLink"
      class="app-main__home-nav"
    >
      <router-link
        class="app-main__home-link"
        to="/"
        :aria-label="t('common_nav.back_home')"
      >
        <span class="app-main__home-icon" aria-hidden="true">←</span>
        <span>{{ t('common_nav.back_home') }}</span>
      </router-link>
      <span v-if="currentPageTitle" class="app-main__page-title">
        {{ currentPageTitle }}
      </span>
    </div>
    <slot v-if="$slots.default" />
    <router-view v-else />
  </section>
</template>

<script setup>
import { computed, defineComponent, onBeforeUnmount, ref } from 'vue';
import { useRouter } from '@/hooks/use-router';
import { useI18n } from '@/intl/i18n';
defineProps({
  showBackLink: {
    type: Boolean,
    default: true
  }
});
defineComponent({
  name: 'AppMain'
});
const router = useRouter();
const { t } = useI18n();
const currentPath = ref(router.currentRoute.path);
const currentMeta = ref(router.currentRoute.meta || {});

function syncCurrentRoute(to) {
  currentPath.value = to.path;
  currentMeta.value = to.meta || {};
}

const removeAfterEach = router.afterEach(syncCurrentRoute);
onBeforeUnmount(() => {
  removeAfterEach();
});

const isHomePage = computed(() =>
  [
    '/',
    '/secure/dashboard',
    '/secure/overview',
    '/secure/statistics',
    '/solutions/demo/dashboard',
    '/solutions/demo/overview'
  ].includes(currentPath.value)
);
const currentPageTitle = computed(() => {
  const meta = currentMeta.value;
  const key = meta.titleKey || meta.pageTitleKey;
  return key ? t(key) : meta.title || '';
});
</script>
<style lang="scss" scoped>
.app-main {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  min-height: 0;
  flex: 1 1 auto;
  padding: 24px 28px 28px;
  background:
    radial-gradient(circle at 88% 2%, rgb(15 118 110 / 6%), transparent 24%),
    radial-gradient(circle at 12% 0%, rgb(15 118 110 / 8%), transparent 28%),
    #E7F5F3;
  overflow: auto;
}

.app-main--home {
  padding: 0;
  background:
    radial-gradient(
      circle at 50% -12%,
      rgb(20 184 166 / 15%),
      transparent 31%
    ),
    radial-gradient(circle at 86% 9%, rgb(20 184 166 / 13%), transparent 24%),
    #E7F5F3;
}

.app-main__home-nav {
  position: sticky;
  z-index: 75;
  top: -12px;
  display: flex;
  align-items: center;
  gap: 12px;
  width: fit-content;
  max-width: 100%;
  min-height: 48px;
  margin: -8px 0 14px;
  padding: 4px 10px 4px 4px;
  border: 1px solid rgb(226 232 240 / 86%);
  border-radius: 999px;
  background: rgb(255 255 255 / 94%);
  box-shadow: 0 7px 24px rgb(23 37 84 / 7%);
  backdrop-filter: blur(12px);
}

.app-main__home-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 12px 0 4px;
  border-radius: 999px;
  color: #172554;
  font-size: 12px;
  font-weight: 620;
  text-decoration: none;
  transition:
    color 150ms ease,
    background-color 150ms ease,
    transform 150ms ease;
}

.app-main__home-link:hover {
  color: #0F766E;
  background: #F1F5F9;
}

.app-main__home-link:active {
  transform: scale(0.98);
}

.app-main__home-link:focus-visible {
  outline: 2px solid #0F766E;
  outline-offset: 2px;
}

.app-main__home-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #F8FAFC;
  color: #475569;
  font-size: 14px;
  line-height: 1;
  transition:
    color 150ms ease,
    background-color 150ms ease;
}

.app-main__home-link:hover .app-main__home-icon {
  background: #F1F5F9;
  color: #0F766E;
}

.app-main__page-title {
  overflow: hidden;
  max-width: min(42vw, 360px);
  padding-right: 8px;
  color: #64748B;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (width <= 1280px) {
  .app-main {
    padding: 18px 20px 22px;
  }
}

@media (width <= 720px) {
  .app-main:not(.app-main--home) {
    padding: 12px 12px 20px;
  }

  .app-main--home {
    padding: 0;
  }

  .app-main__home-nav {
    position: static;
    min-height: 48px;
    margin-top: -4px;
  }

  .app-main__home-link {
    min-height: 44px;
  }

  .app-main__page-title {
    max-width: 42vw;
  }
}
</style>
