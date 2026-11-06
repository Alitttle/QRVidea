<template>
  <div class="collection-detail-page">
    <secure-page-panel>
      <page-section-header>
        <template #title>
          <cuplayer-breadcrumb />
        </template>
      </page-section-header>

      <div class="page-content">
        <collection-detail-layout
          :loading="loading"
          :viewer="record?.viewer || null"
          :form-template="record?.formTemplate || null"
          :form-data="record?.formData"
          :status="record?.status"
        />
      </div>
    </secure-page-panel>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import CuplayerBreadcrumb from '@/components/breadcrumb.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import CollectionDetailLayout from '@/components/user-messages/collection-detail-layout.vue';
import { getFormRecordDetailApi } from '@/apis/column-form-template';
import type { ViewerFormRecord } from '@/types/column-form-template';
import { useRoute } from '@/hooks/use-router';
import { useCommonStore } from '@/store/common';
import { useI18n } from '@/intl/i18n';

const route = useRoute();
const commonStore = useCommonStore();
const { t } = useI18n();

/** 与路由同步的记录 id；避免 setup 只读一次导致复用同页时仍用旧 id 或 NaN */
const recordId = computed(() => {
  const raw = route.params.id;
  const s = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : NaN;
});

const loading = ref(false);
const record = ref<ViewerFormRecord | null>(null);

function applyBreadcrumbFromRoute() {
  const from = String(route.query.from || '');
  const viewerId = String(route.query.viewerId || '');
  const templateId = String(route.query.templateId || '');
  if (from === 'user-detail' && viewerId) {
    commonStore.setBreadcrumbPrefixsOverride([
      {
        text: t('user_messages_collection_detail.crumb_user_list'),
        to: '/secure/user-list'
      },
      {
        text: t('user_messages_collection_detail.crumb_user_detail'),
        to: `/secure/user/detail/${viewerId}`
      }
    ]);
  } else if (from === 'template-detail' && templateId) {
    commonStore.setBreadcrumbPrefixsOverride([
      {
        text: t('user_messages_collection_detail.crumb_users'),
        to: '/secure/user-list'
      },
      {
        text: t('user_messages_collection_detail.crumb_info_collection'),
        to: '/secure/user-messages'
      },
      {
        text: t('user_messages_collection_detail.crumb_collection_detail'),
        to: `/secure/user-messages/detail/${templateId}`
      }
    ]);
  } else {
    commonStore.setBreadcrumbPrefixsOverride(null);
  }
}

async function fetchDetail() {
  const id = recordId.value;
  if (!Number.isFinite(id)) {
    record.value = null;
    return;
  }
  loading.value = true;
  try {
    record.value = await getFormRecordDetailApi(id);
  } catch {
    record.value = null;
    Toast.error(t('user_messages_collection_detail.toast_load_fail'));
  } finally {
    loading.value = false;
  }
}

watch(
  () => ({
    id: recordId.value,
    from: String(route.query.from || ''),
    viewerId: String(route.query.viewerId || ''),
    templateId: String(route.query.templateId || '')
  }),
  () => {
    applyBreadcrumbFromRoute();
    void fetchDetail();
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  commonStore.setBreadcrumbPrefixsOverride(null);
});
</script>

<style lang="scss" scoped>
.collection-detail-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: #F8FAFC;
}

.page-content {
  flex: 1;
  overflow-y: auto;
}

.user-card {
  background: #FFFFFF;
  border-radius: 8px;
  padding: 24px;
  margin-bottom: 16px;

  .user-profile {
    display: flex;
    align-items: center;
    gap: 16px;

    .avatar {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: #F8FAFC;
      object-fit: cover;
    }

    .user-meta {
      .name-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 4px;

        .nickname {
          font-size: 18px;
          font-weight: 600;
          color: #172554;
        }

        .gender-icon {
          font-size: 16px;
          color: #0F766E;
        }
      }

      .form-name {
        font-size: 14px;
        color: #64748B;
      }
    }
  }
}

.collection-info-card {
  background: #FFFFFF;
  border-radius: 8px;
  padding: 24px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: #172554;
  margin-bottom: 20px;
  padding-left: 12px;
  border-left: 4px solid #0F766E;
  line-height: 1;
}

.fields-list {
  padding-left: 12px;

  .field-row {
    margin-bottom: 20px;

    .field-label {
      font-size: 13px;
      color: #64748B;
      display: block;
      margin-bottom: 6px;
    }

    .field-value {
      font-size: 15px;
      color: #172554;
      word-break: break-all;

      .field-image {
        max-width: 80px;
        max-height: 80px;
        border-radius: 4px;
        object-fit: cover;
      }
    }
  }
}

.empty-state {
  text-align: center;
  padding: 48px;
  color: #64748B;
}
</style>
