<template>
  <div class="user-detail-page">
    <secure-page-panel>
      <div class="user-detail-page-header-wrap">
        <page-section-header>
          <template #title>
            <div class="breadcrumb">
              <span class="link" @click="$router.push('/secure/user-list')">
                {{ t('user_detail_page.crumb_user_list') }}
              </span>
              <span class="separator">/</span>
              <span class="current">
                {{ t('user_detail_page.crumb_user_detail') }}
              </span>
            </div>
          </template>
        </page-section-header>
      </div>

      <div class="page-content">
        <!-- User Basic Info -->
        <div class="section-card user-basic-info">
          <div class="user-profile">
            <div class="avatar">
              <img :src="userInfo.avatar || defaultAvatar" alt="avatar" />
            </div>
            <div class="info-content">
              <div class="name-row">
                <span class="nickname">
                  {{ userInfo.realName || userInfo.nickname }}
                </span>
                <plv-icon
                  v-if="userInfo.gender === 'male'"
                  name="male"
                  class="gender-icon male"
                />
                <plv-icon
                  v-if="userInfo.gender === 'female'"
                  name="female"
                  class="gender-icon female"
                />
              </div>
              <div class="tags-row">
                <span
                  v-for="(tag, index) in userInfo.tags"
                  :key="index"
                  class="tag"
                >
                  {{ tag }}
                </span>
                <!-- Fallback if no tags -->
                <span
                  v-if="!userInfo.tags || userInfo.tags.length === 0"
                  class="tag empty-tag"
                >
                  {{ t('user_detail_page.no_tags') }}
                </span>
              </div>
            </div>
          </div>

          <div class="info-grid">
            <div class="info-item">
              <span class="label">
                {{ t('user_detail_page.label_user_id') }}
              </span>
              <span class="value copyable-value">
                {{ userInfo.id || '-' }}
                <cuplayer-button
                  v-if="userInfo.id"
                  link-btn
                  size="small"
                  @click="handleCopyUserId"
                >
                  {{ t('user_detail_page.btn_copy') }}
                </cuplayer-button>
              </span>
            </div>
            <div class="info-item">
              <span class="label">{{ t('user_detail_page.label_phone') }}</span>
              <span class="value">{{ userInfo.phone || '-' }}</span>
            </div>
            <div class="info-item">
              <span class="label">{{ t('user_list.label_real_name') }}</span>
              <span class="value real-name-value">
                <template v-if="!isChild && editingRealName">
                  <pwc-input
                    v-model="realNameDraft"
                    :maxlength="32"
                    :disabled="savingRealName"
                    auto-focus
                    style="width: 200px"
                    @enter="saveRealName"
                  />
                  <cuplayer-button link-btn size="small" @click="saveRealName">
                    {{ t('user_list.detail_save_real_name') }}
                  </cuplayer-button>
                  <cuplayer-button
                    link-btn
                    size="small"
                    @click="cancelEditRealName"
                  >
                    {{ t('user_list.add_user_btn_cancel') }}
                  </cuplayer-button>
                </template>
                <template v-else>
                  <span class="real-name-text">
                    {{ userInfo.realName || '-' }}
                  </span>
                  <plv-icon
                    v-if="!isChild"
                    class="plv-admin-icon-edit real-name-edit-icon"
                    role="button"
                    tabindex="0"
                    :title="t('user_list.detail_edit_real_name')"
                    :aria-label="t('user_list.detail_edit_real_name')"
                    @click="startEditRealName"
                    @keydown.enter="startEditRealName"
                  />
                </template>
              </span>
            </div>
            <div class="info-item">
              <span class="label">
                {{ t('user_detail_page.label_first_login') }}
              </span>
              <span class="value">
                {{
                  userInfo.isActivated ? formatDate(userInfo.created_at) : '-'
                }}
              </span>
            </div>
            <div class="info-item">
              <span class="label">
                {{ t('user_detail_page.label_wechat_unionid') }}
              </span>
              <span class="value">{{ userInfo.weixinUnionId || '-' }}</span>
            </div>
            <div class="info-item">
              <span class="label">
                {{ t('user_detail_page.label_wechat_openid') }}
              </span>
              <span class="value">{{ userInfo.weixinOpenId || '-' }}</span>
            </div>
          </div>
        </div>

        <!-- Statistics -->
        <div class="stats-row">
          <div class="stat-card">
            <div class="stat-label">
              {{ t('user_detail_page.stat_watch_video') }}
              <plv-tooltip
                :content="t('user_detail_page.stat_watch_video_tip')"
                placement="top"
              >
                <i class="el-icon-question help-icon"></i>
              </plv-tooltip>
            </div>
            <div class="stat-value">{{ userStat.watchedVideoCount }}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">
              {{ t('user_detail_page.stat_subscribed_column') }}
              <plv-tooltip
                :content="t('user_detail_page.stat_subscribed_column_tip')"
                placement="top"
              >
                <i class="el-icon-question help-icon"></i>
              </plv-tooltip>
            </div>
            <div class="stat-value">{{ userStat.subscribedColumnCount }}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">
              {{ t('user_detail_page.stat_collection_count') }}
              <plv-tooltip
                :content="t('user_detail_page.stat_collection_count_tip')"
                placement="top"
              >
                <i class="el-icon-question help-icon"></i>
              </plv-tooltip>
            </div>
            <div class="stat-value">{{ userStat.formRecordCount }}</div>
          </div>
        </div>

        <!-- Tabs: Subscribed Columns & Collection Records -->
        <div class="section-card columns-list-section">
          <div class="detail-tab-header">
            <div class="detail-tab-buttons">
              <div
                class="detail-tab-btn"
                :class="{ active: detailTab === 'subscription' }"
                @click="detailTab = 'subscription'"
              >
                {{ t('user_detail_page.tab_subscription') }}
              </div>
              <div
                class="detail-tab-btn"
                :class="{ active: detailTab === 'collection' }"
                @click="detailTab = 'collection'"
              >
                {{ t('user_detail_page.tab_collection') }}
              </div>
            </div>
          </div>

          <!-- Subscription tab -->
          <div v-show="detailTab === 'subscription'">
            <pwc-table
              v-loading="loadingColumns"
              :data="subscribedColumns"
              class="user-detail-table"
              :empty-text="t('user_detail_page.empty')"
              :collapse-color="false"
            >
              <pwc-table-column
                key="subscription-column-info"
                :title="t('user_detail_page.col_column_info')"
                min-width="300px"
              >
                <template #default="{ rowData }">
                  <div class="column-info" @click="handleViewColumn(rowData)">
                    <div class="cover">
                      <img :src="rowData.coverUrl" alt="cover" />
                    </div>
                    <div class="meta">
                      <div class="title" :title="rowData.columnName">
                        {{ rowData.columnName }}
                      </div>
                      <div
                        class="desc"
                        :title="
                          rowData.columnIntro || t('user_detail_page.no_intro')
                        "
                      >
                        {{
                          rowData.columnIntro || t('user_detail_page.no_intro')
                        }}
                      </div>
                    </div>
                  </div>
                </template>
              </pwc-table-column>
              <pwc-table-column
                key="subscription-shelf-at"
                :title="t('user_detail_page.col_shelf_at')"
                width="180px"
              >
                <template #default="{ rowData }">
                  {{ formatDate(rowData.shelfAt) }}
                </template>
              </pwc-table-column>
              <pwc-table-column
                key="subscription-count"
                :title="t('user_detail_page.col_subscription_count')"
                width="100px"
              >
                <template #default="{ rowData }">
                  {{ rowData.subscriptionCount }}
                </template>
              </pwc-table-column>
              <pwc-table-column
                key="subscription-video-count"
                :title="t('user_detail_page.col_video_count')"
                width="100px"
              >
                <template #default="{ rowData }">
                  {{ rowData.videoCount }}
                </template>
              </pwc-table-column>
              <pwc-table-column
                key="subscription-status"
                :title="t('user_detail_page.col_status')"
                width="100px"
              >
                <template #default="{ rowData }">
                  <div class="status-cell">
                    <span
                      class="status-dot"
                      :class="{ active: rowData.isShelf }"
                    ></span>
                    {{
                      rowData.isShelf
                        ? t('user_detail_page.status_on')
                        : t('user_detail_page.status_off')
                    }}
                  </div>
                </template>
              </pwc-table-column>
              <pwc-table-column
                key="subscription-action"
                :title="t('user_detail_page.col_actions')"
                width="100px"
                type="operation"
              >
                <template #default="{ rowData }">
                  <cuplayer-button
                    link-btn
                    type="operate"
                    @click="handleViewColumn(rowData)"
                  >
                    {{ t('user_detail_page.btn_view') }}
                  </cuplayer-button>
                </template>
              </pwc-table-column>
            </pwc-table>

            <div class="pagination-wrapper">
              <plv-config-provider :locale="polyvPaginationLocale">
                <plv-pagination
                  v-model="columnsPageContent.pageNumber"
                  :page-size.sync="columnsPageContent.pageSize"
                  :total-record="columnsPageContent.totalItems"
                  :layout="['prev', 'pager', 'next', 'sizes', 'jumper']"
                  :page-sizes="[10, 20, 50]"
                  @currentChange="handleColumnsPaginationPageChange"
                  @pageSizeChange="handleColumnsPaginationSizeChange"
                />
              </plv-config-provider>
            </div>
          </div>

          <!-- Collection Records tab -->
          <div v-show="detailTab === 'collection'">
            <pwc-table
              v-loading="collectionLoading"
              :data="collectionRecords"
              class="user-detail-table"
              :empty-text="t('user_detail_page.empty')"
              :collapse-color="false"
            >
              <pwc-table-column
                key="collection-form-name"
                :title="t('user_detail_page.col_form_name')"
                min-width="300px"
              >
                <template #default="{ rowData }">
                  {{ rowData.formTemplate?.name || '-' }}
                </template>
              </pwc-table-column>
              <pwc-table-column
                key="collection-created-at"
                :title="t('user_detail_page.col_submitted_at')"
                width="180px"
              >
                <template #default="{ rowData }">
                  {{ formatDate(rowData.created_at) }}
                </template>
              </pwc-table-column>
              <pwc-table-column
                key="collection-action"
                :title="t('user_detail_page.col_actions')"
                width="100px"
                type="operation"
              >
                <template #default="{ rowData }">
                  <cuplayer-button
                    link-btn
                    type="operate"
                    @click="handleViewCollectionDetail(rowData)"
                  >
                    {{ t('user_detail_page.btn_detail') }}
                  </cuplayer-button>
                </template>
              </pwc-table-column>
            </pwc-table>

            <div class="pagination-wrapper">
              <plv-config-provider :locale="polyvPaginationLocale">
                <plv-pagination
                  v-model="collectionPageContent.pageNumber"
                  :page-size.sync="collectionPageContent.pageSize"
                  :total-record="collectionPageContent.totalItems"
                  :layout="['prev', 'pager', 'next', 'sizes', 'jumper']"
                  :page-sizes="[10, 20, 50]"
                  @currentChange="handleCollectionPaginationPageChange"
                  @pageSizeChange="handleCollectionPaginationSizeChange"
                />
              </plv-config-provider>
            </div>
          </div>
        </div>
      </div>
    </secure-page-panel>
  </div>
</template>

<script lang="ts" setup>
import {
  Icon as PlvIcon,
  Tooltip as PlvTooltip,
  Toast,
  ConfigProvider as PlvConfigProvider,
  Pagination as PlvPagination
} from '@polyv/polyv-ui/lib-admin';
import {
  PwcTable,
  PwcTableColumn,
  PwcInput,
  type PageContent
} from '@polyv/vue-components';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from '@/hooks/use-router';
import {
  getViewerStatApi,
  getSubscribedColumnsApi,
  getViewerInfoApi,
  updateViewerApi
} from '@/apis/viewer';
import { getViewerTagsApi } from '@/apis/tag';
import { copyTextToClipboard } from '@/tools/common';
import type {
  Viewer,
  ViewerStat,
  SubscribedColumn,
  OAuthAccount
} from '@/types/viewer';
import type { Tag } from '@/types/tag';
import { defaultAvatar } from '@/utils/const';
import { getViewerFormRecordsApi } from '@/apis/column-form-template';
import type { ViewerFormRecord } from '@/types/column-form-template';
import { useI18n } from '@/intl/i18n';
import { useUserInfoStore } from '@/store/user-info';
import { storeToRefs } from 'pinia';
import { ynToBool } from '@/utils/yn-to-bool';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';
import { displayViewerNickname } from '@/utils/display-viewer-nickname';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { userInfo: accountInfo } = storeToRefs(useUserInfoStore());
const isChild = computed(() => ynToBool(accountInfo.value?.isChild));
const editingRealName = ref(false);
const realNameDraft = ref('');
const savingRealName = ref(false);
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();
const viewerId = route.params.id;

// State
const userInfo = ref<Partial<Viewer>>({ tags: [] });
const displayNickname = computed(() =>
  displayViewerNickname(
    userInfo.value.nickname,
    t('user_detail_page.guest_nickname')
  )
);
const loadingUserInfo = ref(false);
const userStat = ref<ViewerStat>({
  watchedVideoCount: 0,
  subscribedColumnCount: 0,
  formRecordCount: 0,
  watchedDuration: 0
});
const subscribedColumns = ref<SubscribedColumn[]>([]);
const loadingColumns = ref(false);
const columnsPageContent = ref<PageContent>({
  pageNumber: 1,
  pageSize: 10,
  totalItems: 0,
  totalPages: 0,
  contents: []
});

const detailTab = ref<'subscription' | 'collection'>('subscription');
const collectionLoading = ref(false);
const collectionRecords = ref<ViewerFormRecord[]>([]);
const collectionPageContent = ref<PageContent>({
  pageNumber: 1,
  pageSize: 10,
  totalItems: 0,
  totalPages: 0,
  contents: []
});

// Methods
const formatDate = (dateString?: string) => {
  if (!dateString) return '-';
  // Simple format, can be replaced with date-fns or similar
  return dateString;
};

const handleCopyUserId = () => {
  if (!userInfo.value.id) return;
  copyTextToClipboard(String(userInfo.value.id)).then((ok) => {
    if (ok) {
      Toast.success(t('user_detail_page.toast_copy_ok'));
    } else {
      Toast.error(t('user_detail_page.toast_copy_fail'));
    }
  });
};

const startEditRealName = () => {
  if (isChild.value) return;
  realNameDraft.value = userInfo.value.realName || '';
  editingRealName.value = true;
};
const cancelEditRealName = () => {
  editingRealName.value = false;
  realNameDraft.value = '';
};
/** 保存用户姓名：点击「保存」或输入框内回车触发 */
const saveRealName = async () => {
  if (isChild.value) {
    Toast.error(t('user_list.error_main_only_set_real_name'));
    return;
  }
  if (!editingRealName.value || savingRealName.value) {
    return;
  }
  const nextRealName = (realNameDraft.value || '').trim();
  if (nextRealName === (userInfo.value.realName || '').trim()) {
    cancelEditRealName();
    return;
  }
  savingRealName.value = true;
  try {
    const res = await updateViewerApi({
      viewerId: String(userInfo.value.id || ''),
      realName: nextRealName
    });
    // 重名时服务端会自动加数字，回显服务端最终姓名
    userInfo.value.realName = res?.realName || nextRealName;
    editingRealName.value = false;
    realNameDraft.value = '';
    Toast.success(t('user_list.toast_update_real_name_ok'));
  } catch (e: any) {
    Toast.error(e?.message || t('user_list.error_main_only_set_real_name'));
  } finally {
    savingRealName.value = false;
  }
};

const fetchUserInfo = async () => {
  loadingUserInfo.value = true;
  try {
    const data = await getViewerInfoApi(viewerId);
    if (data) {
      const viewerData = data;
      // 从 oauthAccounts 中提取微信信息
      const weixinAccount = viewerData.oauthAccounts?.find(
        (account: OAuthAccount) => account.provider === 'weixin'
      );

      userInfo.value = {
        id: viewerData.id,
        nickname: viewerData.nickname,
        avatar: viewerData.avatar,
        email: viewerData.email,
        phone: viewerData.phone,
        realName: viewerData.realName || '',
        created_at: viewerData.created_at,
        updated_at: viewerData.updated_at,
        tags: viewerData.tags || [],
        isActivated: viewerData.isActivated,
        // 微信相关字段
        weixinUnionId: weixinAccount?.unionid || '',
        weixinOpenId: weixinAccount?.openid || ''
      };
    }
  } catch (e) {
    // console.error('Failed to fetch viewer info', e);
    // 保持 userInfo 为空
  } finally {
    loadingUserInfo.value = false;
  }
};

const fetchUserStat = async () => {
  try {
    const res = await getViewerStatApi(viewerId);
    if (res) {
      userStat.value = {
        ...res,
        formRecordCount: res.formRecordCount ?? 0,
        watchedDuration: res.watchedDuration || 72 // Mock default from screenshot if 0
      };
    }
  } catch (e) {
    // console.error('Failed to fetch user stats', e);
  }
};

const fetchTags = async () => {
  try {
    const res = await getViewerTagsApi(viewerId);
    if (res && res.tags) {
      // 将Tag对象数组转换为字符串数组（标签名称）
      const tagNames = res.tags.map((tag: Tag) => tag.name);
      userInfo.value.tags = tagNames;
    }
  } catch (e) {
    // console.error('Failed to fetch viewer tags', e);
    // 如果API调用失败，保持默认的mock数据
  }
};

const fetchColumns = async () => {
  loadingColumns.value = true;
  try {
    const res = await getSubscribedColumnsApi(viewerId, {
      page: columnsPageContent.value.pageNumber,
      pageSize: columnsPageContent.value.pageSize
    });
    subscribedColumns.value = res.list || [];
    const total = res.total || 0;
    columnsPageContent.value.totalItems = total;
    columnsPageContent.value.totalPages = Math.ceil(
      total / columnsPageContent.value.pageSize
    );
  } catch (e) {
    subscribedColumns.value = [];
    columnsPageContent.value.totalItems = 0;
    columnsPageContent.value.totalPages = 0;
  } finally {
    loadingColumns.value = false;
  }
};

function handleColumnsPaginationPageChange() {
  fetchColumns();
}

function handleColumnsPaginationSizeChange(size: number) {
  columnsPageContent.value.pageSize = size;
  columnsPageContent.value.pageNumber = 1;
  fetchColumns();
}

const handleViewColumn = (column: SubscribedColumn) => {
  router.push(`/secure/video-column/edit/${column.columnId}`);
};

const fetchCollectionRecords = async () => {
  collectionLoading.value = true;
  try {
    const res = await getViewerFormRecordsApi(viewerId, {
      page: collectionPageContent.value.pageNumber,
      pageSize: collectionPageContent.value.pageSize
    });
    collectionRecords.value = res.list || [];
    const total = res.total || 0;
    collectionPageContent.value.totalItems = total;
    collectionPageContent.value.totalPages = Math.ceil(
      total / collectionPageContent.value.pageSize
    );
  } catch {
    collectionRecords.value = [];
    collectionPageContent.value.totalItems = 0;
    collectionPageContent.value.totalPages = 0;
  } finally {
    collectionLoading.value = false;
  }
};

function handleCollectionPaginationPageChange() {
  fetchCollectionRecords();
}

function handleCollectionPaginationSizeChange(size: number) {
  collectionPageContent.value.pageSize = size;
  collectionPageContent.value.pageNumber = 1;
  fetchCollectionRecords();
}

const handleViewCollectionDetail = (record: ViewerFormRecord) => {
  router.push({
    path: `/secure/user-messages/collection-detail/${record.id}`,
    query: {
      from: 'user-detail',
      viewerId: String(viewerId)
    }
  });
};

watch(detailTab, (tab) => {
  if (tab === 'collection') {
    fetchCollectionRecords();
  } else {
    fetchColumns();
  }
});

onMounted(() => {
  fetchUserInfo();
  fetchUserStat();
  fetchColumns();
  fetchTags();
});
</script>

<style lang="scss" scoped>
.user-detail-page {
  padding: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: #F8FAFC; // Main background
}

.user-detail-page-header-wrap {
  padding: 0;
  margin-bottom: 0;
}

.breadcrumb {
  margin: 0;
  display: flex;
  align-items: center;
  font-size: 18px;
  font-weight: 600;
  line-height: 25px;
  color: #475569;

  .link {
    cursor: pointer;
    color: #475569;

    &:hover {
      color: #0F766E;
    }
  }

  .separator {
    margin: 0 6px;
    font-size: 12px;
    font-weight: 400;
    color: #64748B;
  }

  .current {
    color: #475569;
    font-weight: 600;
  }
}

.page-content {
  flex: 1;
  overflow-y: auto;
  padding: 0 24px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section-card {
  background: #FFFFFF;
  border-radius: 8px;
  padding: 24px;
}

/* User Basic Info */
.user-basic-info {
  display: flex;
  flex-direction: column;
  gap: 24px;

  .user-profile {
    display: flex;
    align-items: center;
    gap: 16px;

    .avatar {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      overflow: hidden;
      background: #F8FAFC;
      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }

    .info-content {
      display: flex;
      flex-direction: column;
      gap: 8px;

      .name-row {
        display: flex;
        align-items: center;
        gap: 8px;

        .nickname {
          font-size: 18px;
          font-weight: 600;
          color: #172554;
        }

        .gender-icon {
          font-size: 16px;
          &.male {
            color: #0F766E;
          }
          &.female {
            color: #DC2626;
          }
        }
      }

      .tags-row {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;

        .tag {
          font-size: 12px;
          padding: 2px 8px;
          background: #F8FAFC;
          color: #475569;
          border-radius: 2px;

          &.empty-tag {
            color: #64748B;
            background: transparent;
            padding: 0;
          }
        }
      }
    }
  }

  .info-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 24px;
    padding-top: 24px;
    border-top: 1px solid #F1F5F9;

    .info-item {
      display: flex;
      flex-direction: column;
      gap: 4px;

      .label {
        font-size: 12px;
        color: #64748B;
      }
      .value {
        font-size: 14px;
        color: #172554;

        &.copyable-value {
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }

        &.real-name-value {
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }
      }

      .real-name-edit-icon {
        font-size: 20px;
        color: #64748B;
        cursor: pointer;

        &:hover {
          color: #0F766E;
        }
      }
    }
  }
}

/* Stats Cards */
.stats-row {
  display: flex;
  gap: 17px;
  padding: 24px;
  background-color: #FFFFFF;
  height: 142px;
  border-radius: 8px;

  .stat-card {
    background: #F8FAFC;
    padding: 16px 20px;
    border-radius: 4px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 154px;
    height: 94px;
    justify-content: center;
    align-items: flex-start;

    .stat-label {
      font-size: 14px;
      color: #475569;
      display: flex;
      align-items: center;
      gap: 4px;

      .help-icon {
        font-size: 14px;
        color: #E2E8F0;
        cursor: pointer;
      }
    }

    .stat-value {
      font-size: 28px;
      font-weight: 600;
      color: #172554;
      font-family: D-DIN-PRO;
    }

    &.active-stat {
      border: 1px solid #0F766E;
      position: relative;

      // Optional: Add the purple dashed outline effect from screenshot if needed,
      // but usually 'border' is enough. Screenshot shows a purple box around the value/label.
      // Let's stick to a cleaner active state.
    }
  }
}

.detail-tab-header {
  margin-bottom: 16px;

  .detail-tab-buttons {
    display: inline-flex;
    background: #F8FAFC;
    padding: 4px;
    border-radius: 4px;

    .detail-tab-btn {
      padding: 6px 24px;
      font-size: 14px;
      cursor: pointer;
      border-radius: 4px;
      color: #475569;
      transition: all 0.3s;

      &.active {
        background: #FFFFFF;
        color: #0F766E;
        font-weight: 500;
        box-shadow: 0 2px 4px rgba(11, 18, 32, 0.05);
      }
    }
  }
}

/* Columns List */
.columns-list-section {
  display: flex;
  flex-direction: column;

  .column-info {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    cursor: pointer;

    .cover {
      width: 80px;
      height: 45px;
      border-radius: 8px;
      overflow: hidden;
      background: #F8FAFC;
      flex-shrink: 0;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }

    .meta {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      height: 45px;
      overflow: hidden;

      .title {
        font-size: 14px;
        color: #172554;
        font-weight: 500;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 200px;
      }

      .desc {
        font-size: 12px;
        color: #64748B;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 200px;
      }
    }
  }

  .status-cell {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    color: #172554;

    .status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #E2E8F0;

      &.active {
        background: #0F766E;
      }
    }
  }

  .pagination-wrapper {
    margin-top: 16px;
    display: flex;
    justify-content: flex-end;
  }
}
</style>
