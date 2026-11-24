<template>
  <div
    class="page-section-header"
    :class="{ 'page-section-header--has-actions': $slots.actions }"
  >
    <div class="page-section-header__head-wrap">
      <div class="page-section-header__heading">
        <span class="page-section-header__eyebrow">
          <i aria-hidden="true"></i>
          QRVidea · {{ t('common_nav.workspace') }}
        </span>
        <slot name="title">
          <h2 v-if="title" class="page-section-header__title">{{ title }}</h2>
        </slot>
      </div>
      <div v-if="$slots.actions" class="page-section-header__actions">
        <!-- 不占文档流高度，与 #title 同一视觉行、对齐用户列表等纯标题页的分割线位置 -->
        <slot name="actions" />
      </div>
    </div>
    <div v-if="subtitle || $slots.append" class="page-section-header__meta">
      <span v-if="subtitle" class="page-section-header__subtitle">
        {{ subtitle }}
      </span>
      <span v-if="$slots.append" class="page-section-header__append">
        <slot name="append"></slot>
      </span>
    </div>
    <div v-if="workspaceTags.length" class="page-section-header__context">
      <span v-for="tag in workspaceTags" :key="tag">{{ tag }}</span>
    </div>
    <div v-if="showDivider" class="page-section-header__divider"></div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from '@/hooks/use-router';
import { useI18n } from '@/intl/i18n';

defineProps({
  title: {
    type: String,
    default: ''
  },
  subtitle: {
    type: String,
    default: ''
  },
  showDivider: {
    type: Boolean,
    default: true
  }
});

const router = useRouter();
const { t } = useI18n();
const workspaceTags = computed(() => {
  const path = router.currentRoute.path || '';
  let keys: string[] = [];
  if (path.startsWith('/secure/custom-page')) {
    keys = [
      'nav_sidebar.custom_page',
      'nav_sidebar.custom_page_create',
      'nav_sidebar.custom_page_manage'
    ];
  } else if (
    path === '/secure/video' ||
    path.startsWith('/secure/video-column') ||
    path.startsWith('/secure/album') ||
    path.startsWith('/secure/user-video-category')
  ) {
    keys = ['nav_sidebar.video', 'nav_sidebar.column', 'nav_sidebar.album'];
  } else if (path.startsWith('/secure/user')) {
    keys = [
      'nav_sidebar.user_system',
      'nav_sidebar.user_list',
      'nav_sidebar.info_collection'
    ];
  } else if (path.startsWith('/secure/material')) {
    keys = [];
  } else if (path.startsWith('/secure/account')) {
    keys = [
      'nav_sidebar.account',
      'nav_sidebar.account_info',
      'nav_sidebar.change_password'
    ];
  } else if (path.startsWith('/secure/global-setting')) {
    keys = [
      'common_nav.setting_video',
      'common_nav.setting_host',
      'common_nav.setting_footer'
    ];
  }
  return keys.map((key) => t(key)).filter(Boolean);
});
</script>

<style scoped lang="scss">
/* 与 MainContainer（.main-content-shell）/ SecurePagePanel 内边距配套：整块标题区（含分割线）距下方正文统一为 20px */
.page-section-header {
  position: relative;
  margin-top: 0;
  margin-bottom: 18px;
  padding: 18px 20px 0;
  border: 1px solid #E7F5F3;
  border-radius: 16px;
  background:
    radial-gradient(circle at 92% 8%, rgb(15 118 110 / 8%), transparent 26%),
    radial-gradient(circle at 12% 12%, rgb(15 118 110 / 10%), transparent 32%),
    linear-gradient(135deg, #E7F5F3, #ffffff);

  &::after {
    content: '';
    position: absolute;
    top: 8px;
    right: 5%;
    width: 150px;
    height: 150px;
    border: 1px solid rgb(15 118 110 / 8%);
    border-radius: 50%;
    pointer-events: none;
  }
}

.page-section-header__head-wrap {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  min-height: 34px;
}

.page-section-header__heading {
  flex: 1;
  min-height: 0;
}

.page-section-header--has-actions .page-section-header__heading {
  min-width: 0;
}

.page-section-header__actions {
  position: static;
  z-index: 1;
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}

.page-section-header__eyebrow {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 6px;
  color: #64748B;
  font-size: 9px;
  font-weight: 750;
  letter-spacing: 0.14em;
  text-transform: uppercase;

  i {
    width: 18px;
    height: 2px;
    border-radius: 99px;
    background: linear-gradient(90deg, #0F766E, #0d9488);
  }
}

.page-section-header__title {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  color: #172554;
  font-size: 23px;
  font-weight: 680;
  line-height: 32px;
  letter-spacing: -0.025em;

  &::before {
    content: '';
    width: 5px;
    height: 23px;
    border-radius: 99px;
    background: linear-gradient(180deg, #0F766E, #0d9488);
    box-shadow: 0 4px 12px rgb(15 118 110 / 20%);
  }
}

/*
 * 标题槽内使用 Cuplayer 面包屑（plv-breadcrumb）时，与上方默认 h2 标题视觉一致；
 * 覆盖 breadcrumb.vue 中 68px 高度与 16px 字号，避免与「仅 :title 的列表页」标题区错位。
 */
.page-section-header__heading :deep(.c-breadcrumb-nav) {
  height: auto;
  min-height: 0;
  align-items: center;
}

.page-section-header__heading :deep(.c-breadcrumb-nav__comp) {
  font-size: 21px !important;
  line-height: 30px !important;
  font-weight: 650 !important;
}

.page-section-header__heading
  :deep(.c-breadcrumb-nav__comp .plv-breadcrumb-item) {
  color: #475569 !important;
}

.page-section-header__heading
  :deep(.c-breadcrumb-nav__comp .plv-breadcrumb-item:last-of-type) {
  color: #172554 !important;
}

.page-section-header__heading
  :deep(.c-breadcrumb-nav__comp .plv-breadcrumb-item a) {
  color: inherit;
  font-weight: inherit;
  text-decoration: none;
}

.page-section-header__heading
  :deep(.c-breadcrumb-nav__comp .plv-breadcrumb-item a:hover) {
  color: #0F766E;
}

.page-section-header__heading
  :deep(.c-breadcrumb-nav__comp .plv-breadcrumb__item__separator) {
  font-size: 12px;
  font-weight: 400;
  color: #64748B;
  margin-left: 6px !important;
  margin-right: 6px !important;
}

.page-section-header__heading :deep(.c-breadcrumb-nav__name) {
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  color: #475569;
}

.page-section-header__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px 12px;
  margin-top: 6px;
}

.page-section-header__subtitle {
  max-width: 760px;
  color: #64748B;
  font-size: 13px;
  font-weight: 400;
  line-height: 1.65;
}

.page-section-header__context {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;

  span {
    display: inline-flex;
    align-items: center;
    min-height: 24px;
    padding: 0 9px;
    border: 1px solid #E7F5F3;
    border-radius: 999px;
    color: #64748B;
    background: rgb(255 255 255 / 72%);
    font-size: 9px;
    font-weight: 620;
    backdrop-filter: blur(8px);

    &:first-child {
      border-color: #E7F5F3;
      color: #0F766E;
      background: #F8FAFC;
    }
  }
}

.page-section-header__append {
  display: inline-flex;
  align-items: center;
}

.page-section-header__divider {
  height: 1px;
  margin-top: 16px;
  margin-right: -20px;
  margin-left: -20px;
  background: #F8FAFC;
}

@media (width <= 720px) {
  .page-section-header {
    padding: 15px 15px 0;
    border-radius: 14px;

    &::after {
      display: none;
    }
  }

  .page-section-header__head-wrap {
    align-items: stretch;
    flex-direction: column;
    gap: 0;
  }

  .page-section-header__title {
    font-size: 20px;
    line-height: 29px;

    &::before {
      height: 20px;
    }
  }

  .page-section-header--has-actions .page-section-header__heading {
    padding-right: 0;
  }

  .page-section-header__actions {
    position: static;
    justify-content: flex-start;
    margin-top: 12px;
  }

  .page-section-header__divider {
    margin-right: -15px;
    margin-left: -15px;
  }
}
</style>
