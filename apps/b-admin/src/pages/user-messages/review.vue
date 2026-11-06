<template>
  <div class="review-page">
    <secure-page-panel>
      <page-section-header>
        <template #title>
          <cuplayer-breadcrumb />
        </template>
      </page-section-header>

      <div class="review-toolbar">
        <div class="toolbar-left">
          <plv-input
            v-model="keyword"
            :placeholder="t('user_messages_review.search_placeholder')"
            class="search-input"
            prefix-icon="search"
          ></plv-input>
        </div>
        <cuplayer-button type="operate" @click="fetchRecords">
          <plv-icon class="plv-admin-icon-refresh" />
          {{ t('user_messages_review.btn_refresh') }}
        </cuplayer-button>
      </div>

      <div v-loading="loading" class="review-list">
        <template v-if="currentRecord">
          <div
            v-loading="detailLoading && !currentDetail"
            class="review-item review-item-single review-detail-host"
          >
            <collection-detail-layout
              v-if="currentDetail"
              :loading="false"
              :viewer="
                currentDetail.viewer ?? currentRecord.viewer ?? undefined
              "
              :form-template="currentDetail.formTemplate ?? undefined"
              :form-data="currentDetail.formData"
              :status="currentRecord.status"
              :show-gender-icon="false"
            >
              <template #actions>
                <div class="review-actions">
                  <cuplayer-button
                    type="normal"
                    @click="handleApprove(currentRecord)"
                  >
                    {{ t('user_messages_review.btn_approve') }}
                  </cuplayer-button>
                  <cuplayer-button
                    type="operate"
                    @click="handleReject(currentRecord)"
                  >
                    {{ t('user_messages_review.btn_reject') }}
                  </cuplayer-button>
                  <cuplayer-button type="cancel" @click="handlePrev">
                    {{ t('user_messages_review.btn_prev') }}
                  </cuplayer-button>
                  <cuplayer-button type="cancel" @click="handleNext">
                    {{ t('user_messages_review.btn_next') }}
                  </cuplayer-button>
                </div>
              </template>
            </collection-detail-layout>
            <div
              v-else-if="!detailLoading && !currentDetail"
              class="empty-state detail-retry-panel"
            >
              <p>{{ t('user_messages_review.toast_load_fail') }}</p>
              <cuplayer-button type="operate" @click="loadCurrentDetail">
                <plv-icon class="plv-admin-icon-refresh" />
                {{ t('user_messages_review.btn_refresh') }}
              </cuplayer-button>
            </div>
          </div>
        </template>

        <div v-if="!loading && !records.length" class="empty-state">
          {{ t('user_messages_review.empty_none') }}
        </div>
        <div
          v-else-if="!loading && records.length && !currentRecord"
          class="empty-state"
        >
          {{ t('user_messages_review.empty_done') }}
        </div>
      </div>
    </secure-page-panel>

    <!-- Reject dialog -->
    <plv-dialog
      v-model="showRejectDialog"
      :title="t('user_messages_review.reject_title')"
      width="420px"
      append-to-body
    >
      <pwc-input
        v-model="rejectNote"
        use-textarea
        :rows="3"
        :maxlength="255"
        show-word-limit
        :placeholder="t('user_messages_review.reject_placeholder')"
      />
      <template #footer>
        <div class="dialog-footer">
          <cuplayer-button type="cancel" @click="showRejectDialog = false">
            {{ t('user_messages_review.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button type="delete" @click="confirmReject">
            {{ t('user_messages_review.btn_confirm_reject') }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount, computed } from 'vue';
import {
  Input as PlvInput,
  Icon as PlvIcon,
  Dialog as PlvDialog,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { PwcInput } from '@polyv/vue-components';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import CuplayerBreadcrumb from '@/components/breadcrumb.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import CollectionDetailLayout from '@/components/user-messages/collection-detail-layout.vue';
import {
  getColumnFormRecordsApi,
  getFormRecordDetailApi,
  reviewFormRecordApi
} from '@/apis/column-form-template';
import {
  ViewerFormRecord,
  type GetFormRecordsParams
} from '@/types/column-form-template';
import { useRoute } from '@/hooks/use-router';
import { useCommonStore } from '@/store/common';
import { useI18n } from '@/intl/i18n';

const route = useRoute();
const columnId = route.params.columnId;
const commonStore = useCommonStore();
const { t } = useI18n();

const loading = ref(false);
const detailLoading = ref(false);
const keyword = ref('');
const page = ref(1);
const pageSize = ref(1);
const total = ref(0);
const records = ref<ViewerFormRecord[]>([]);
const currentIndex = ref(0);
const currentDetail = ref<ViewerFormRecord | null>(null);

const showRejectDialog = ref(false);
const rejectNote = ref('');
const rejectTargetId = ref<number | null>(null);

const currentRecord = computed(() => records.value[currentIndex.value] ?? null);

async function loadCurrentDetail() {
  const record = currentRecord.value;
  if (!record) {
    currentDetail.value = null;
    return;
  }
  detailLoading.value = true;
  currentDetail.value = null;
  try {
    const detail = await getFormRecordDetailApi(record.id);
    currentDetail.value = detail;
  } catch {
    Toast.error(t('user_messages_review.toast_load_fail'));
  } finally {
    detailLoading.value = false;
  }
}

async function fetchRecords() {
  loading.value = true;
  try {
    const params: GetFormRecordsParams = {
      page: page.value,
      pageSize: pageSize.value,
      status: 0
    };
    if (keyword.value) params.keyword = keyword.value;

    const res = await getColumnFormRecordsApi(columnId, params);
    records.value = res.list || [];
    total.value = res.total || 0;
    currentIndex.value = 0;
    // currentRecord 的 watch 会在列表替换后加载详情，避免重复请求同一记录。
  } catch {
    records.value = [];
    currentDetail.value = null;
  } finally {
    loading.value = false;
  }
}

function refreshPendingList() {
  page.value = 1;
  fetchRecords();
}

function handleNext() {
  if (currentIndex.value < records.value.length - 1) {
    currentIndex.value += 1;
    loadCurrentDetail();
    return;
  }
  const totalPages = Math.ceil(total.value / pageSize.value) || 1;
  if (page.value < totalPages) {
    page.value += 1;
    fetchRecords();
  } else {
    Toast.info(t('user_messages_review.toast_last'));
  }
}

function handlePrev() {
  if (currentIndex.value > 0) {
    currentIndex.value -= 1;
    loadCurrentDetail();
    return;
  }
  if (page.value > 1) {
    page.value -= 1;
    fetchRecords();
  } else {
    Toast.info(t('user_messages_review.toast_first'));
  }
}

watch(currentRecord, (record) => {
  if (record) loadCurrentDetail();
  else currentDetail.value = null;
});

async function handleApprove(record: ViewerFormRecord) {
  try {
    await reviewFormRecordApi(record.id, { status: 1 });
    Toast.success(t('user_messages_review.toast_approve_ok'));
    refreshPendingList();
  } catch {
    Toast.error(t('user_messages_review.toast_action_fail'));
  }
}

function handleReject(record: ViewerFormRecord) {
  rejectTargetId.value = record.id;
  rejectNote.value = '';
  showRejectDialog.value = true;
}

async function confirmReject() {
  if (!rejectTargetId.value) return;
  try {
    await reviewFormRecordApi(rejectTargetId.value, {
      status: 2,
      reviewNote: rejectNote.value
    });
    Toast.success(t('user_messages_review.toast_reject_ok'));
    showRejectDialog.value = false;
    refreshPendingList();
  } catch {
    Toast.error(t('user_messages_review.toast_action_fail'));
  }
}

watch(keyword, () => {
  page.value = 1;
  fetchRecords();
});

onMounted(() => {
  commonStore.setBreadcrumbPrefixsOverride([
    { textKey: 'nav_sidebar.column', to: '/secure/video-column' },
    {
      textKey: 'video_column_edit.route_title',
      to: `/secure/video-column/edit/${columnId}`
    }
  ]);
  fetchRecords();
});

onBeforeUnmount(() => {
  commonStore.setBreadcrumbPrefixsOverride(null);
});
</script>

<style lang="scss" scoped>
.review-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 0 24px 24px;
}

.review-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 0;

  .toolbar-left {
    display: flex;
    gap: 12px;
    align-items: center;

    .search-input {
      width: 280px;

      .input-label {
        font-size: 14px;
        color: #172554;
        white-space: nowrap;
      }
    }

    .status-select {
      width: 160px;
    }
  }
}

.review-list {
  flex: 1;
  overflow-y: auto;
}

.review-detail-host {
  min-height: 200px;
}

.detail-retry-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.review-item {
  border: 1px solid #F1F5F9;
  border-radius: 4px;
  margin-bottom: 8px;
  overflow: hidden;

  &.review-item-single {
    margin-bottom: 16px;

    .item-header {
      cursor: default;
      padding: 16px 24px;

      &:hover {
        background: transparent;
      }
    }

    .item-detail {
      padding: 16px 24px 24px;
    }
  }

  .item-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 16px;
    transition: background 0.2s;

    .header-left {
      display: flex;
      align-items: center;
      gap: 10px;

      .avatar {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: #F8FAFC;
        object-fit: cover;
      }

      .nickname {
        font-size: 14px;
        color: #172554;
        font-weight: 500;
      }

      .status-tag {
        font-size: 12px;
        padding: 2px 8px;
        border-radius: 2px;
      }
    }
  }

  .item-detail {
    border-top: 1px solid #F1F5F9;
    padding: 16px 56px;
    background: #F8FAFC;

    .detail-fields {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .detail-field-row {
      .field-label {
        font-size: 12px;
        color: #64748B;
        display: block;
        margin-bottom: 4px;
      }

      .field-value {
        font-size: 14px;
        color: #172554;
        word-break: break-all;

        .field-image {
          max-width: 60px;
          max-height: 60px;
          border-radius: 4px;
          object-fit: cover;
        }

        .empty-value {
          color: #E2E8F0;
        }
      }

      &.detail-field-row-inline {
        display: flex;
        flex-wrap: wrap;
        gap: 24px 48px;
        align-items: flex-start;

        .inline-field {
          min-width: 120px;

          .field-label {
            margin-bottom: 4px;
          }
        }
      }
    }
  }
}

.review-actions {
  display: flex;
  gap: 12px;
  padding: 0 0 24px;
}

.empty-state {
  text-align: center;
  padding: 48px;
  color: #64748B;
  font-size: 14px;
}

.pagination-container {
  display: flex;
  justify-content: flex-end;
  padding-top: 16px;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
