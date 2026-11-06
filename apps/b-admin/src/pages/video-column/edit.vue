<template>
  <div class="video-column-edit-page">
    <secure-page-panel>
      <page-section-header>
        <template #title>
          <cuplayer-breadcrumb />
        </template>
      </page-section-header>

      <div class="page-content">
        <!-- Top Section: Column Info -->
        <div v-loading="columnLoading" class="column-info-card">
          <div class="card-header">
            <div class="actions">
              <cuplayer-button
                link-btn
                class="icon-btn"
                @click="handleEditColumn"
              >
                <plv-icon class="plv-admin-icon-change" />
              </cuplayer-button>
              <cuplayer-button
                link-btn
                class="icon-btn"
                @click="handleShareColumn"
              >
                <div class="share-icon"></div>
              </cuplayer-button>
            </div>
          </div>
          <div class="info-left">
            <div class="cover">
              <img
                v-if="columnInfo.coverUrl"
                :src="columnInfo.coverUrl"
                alt="cover"
              />
              <div v-else class="cover-placeholder">
                <plv-icon name="image" />
              </div>
            </div>
            <div class="details">
              <div class="title-row">
                <h3 class="title">{{ columnInfo.columnName }}</h3>
              </div>
              <div class="desc">
                {{
                  columnInfo.columnIntro || t('video_column_edit_page.no_intro')
                }}
              </div>
              <div class="meta-row column-meta-row">
                <span class="meta-item">
                  <span class="meta-item-label">
                    {{ t('video_column_edit_page.publish_channel_label') }}
                  </span>
                  <span class="meta-item-value">
                    {{ t('video_column_create.channel_web') }}
                  </span>
                </span>
                <span class="meta-item">
                  <span class="meta-item-label">
                    {{ t('video_column_edit_page.shelf_time_label') }}
                  </span>
                  <span class="meta-item-value">
                    {{
                      columnInfo.shelfStatus === 1 && columnInfo.shelfAt
                        ? formatDate(columnInfo.shelfAt)
                        : '-'
                    }}
                  </span>
                </span>
              </div>
              <div v-if="columnInfo.accessType === 'password'" class="meta-row">
                <span class="meta-item password">
                  <span class="meta-item-label">
                    {{ t('video_column_edit_page.password_label') }}
                  </span>
                  <span class="meta-item-value">
                    {{ showPassword ? columnInfo.accessPassword : '******' }}
                  </span>
                  <button
                    type="button"
                    class="password-visibility-btn"
                    @click="showPassword = !showPassword"
                  >
                    <plv-icon :icon="showPassword ? 'view' : 'hide'" />
                  </button>
                </span>
              </div>
            </div>
          </div>
          <div class="info-right">
            <span class="status-text">
              {{
                t('video_column_edit_page.update_to_episode', {
                  count: columnInfo.videoCount || 0
                })
              }}
            </span>
            <span class="divider">|</span>
            <span class="status-text">
              {{ t('video_column_edit_page.status_updating') }}
            </span>
          </div>
        </div>

        <!-- Statistics and Content Section -->
        <div class="stats-and-content-container">
          <!-- Middle Section: Statistics -->
          <div class="section-title">
            {{ t('video_column_edit_page.section_stats') }}
          </div>
          <div v-loading="statsLoading" class="statistics-row">
            <div class="stat-card">
              <div class="label">
                {{ t('video_column_edit_page.stat_pv') }}
              </div>
              <div class="value">
                {{ statistics.viewCount?.toLocaleString() || 0 }}
              </div>
            </div>
            <div class="stat-card">
              <div class="label">
                {{ t('video_column_edit_page.stat_uv') }}
              </div>
              <div class="value">
                {{ statistics.viewerCount?.toLocaleString() || 0 }}
              </div>
            </div>
            <div class="stat-card">
              <div class="label">
                {{ t('video_column_edit_page.stat_subscribe') }}
              </div>
              <div class="value">
                {{ statistics.subscriptionCount?.toLocaleString() || 0 }}
              </div>
            </div>
            <div class="stat-card">
              <div class="label">
                {{ t('video_column_edit_page.stat_collected') }}
              </div>
              <div class="value">
                {{ collectedInfoCount }}
              </div>
            </div>
          </div>

          <!-- Bottom Section: Tabs -->
          <div class="section-title">
            {{ t('video_column_edit_page.section_content') }}
          </div>
          <div class="tabs-container">
            <div class="tab-header">
              <div class="tab-buttons">
                <div
                  class="tab-btn"
                  :class="{ active: activeTab === 'content' }"
                  @click="activeTab = 'content'"
                >
                  {{ t('video_column_edit_page.tab_content') }}
                </div>
                <div
                  class="tab-btn"
                  :class="{ active: activeTab === 'subscription' }"
                  @click="activeTab = 'subscription'"
                >
                  {{ t('video_column_edit_page.tab_subscribers') }}
                </div>
                <div
                  class="tab-btn"
                  :class="{ active: activeTab === 'collection' }"
                  @click="activeTab = 'collection'"
                >
                  {{ t('video_column_edit_page.tab_collection') }}
                </div>
                <div
                  class="tab-btn"
                  :class="{ active: activeTab === 'learningMaterial' }"
                  @click="activeTab = 'learningMaterial'"
                >
                  {{ t('video_column_edit_page.tab_learning_material') }}
                </div>
              </div>
              <div v-if="activeTab === 'content'" class="tab-header-actions">
                <plv-input
                  v-model="contentSearchKeyword"
                  :placeholder="
                    t('video_column_edit_page.content_search_placeholder')
                  "
                  class="search-input"
                  suffix-icon="search"
                  @keyup.enter="fetchContentList"
                  @change="fetchContentList"
                />
                <plv-button type="operate" @click="handleAddContent">
                  {{ t('video_column_edit_page.btn_add_video') }}
                </plv-button>
              </div>
            </div>

            <!-- Content Management Tab -->
            <div v-if="activeTab === 'content'" class="tab-content">
              <pwc-table
                key="content-table"
                v-loading="contentLoading"
                :data="contentList"
                :row-key="getContentRowKey"
                class="content-table"
                :collapse-color="false"
              >
                <pwc-table-column width="55">
                  <template #header>
                    <div class="col-checkbox">
                      <plv-checkbox
                        :checked="isAllContentSelected"
                        @change="handleSelectAllContent"
                      />
                    </div>
                  </template>
                  <template #default="{ rowData }">
                    <div class="col-checkbox">
                      <plv-checkbox
                        :checked="isContentSelected(rowData.videoPoolId)"
                        @change="
                          handleContentCheckboxChange(
                            rowData.videoPoolId,
                            $event
                          )
                        "
                      />
                    </div>
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('video_column_edit_page.col_content_info')"
                  min-width="300px"
                >
                  <template #default="{ rowData }">
                    <div
                      class="video-info"
                      @click="handlePreviewVideo(rowData)"
                    >
                      <div class="cover">
                        <img :src="rowData.coverImage" alt="" />
                        <div class="duration">
                          {{ rowData.durationFormatted }}
                        </div>
                      </div>
                      <div class="meta">
                        <div class="title" :title="rowData.title">
                          {{ rowData.title }}
                        </div>
                        <div class="desc" :title="rowData.describ">
                          {{ rowData.describ }}
                        </div>
                      </div>
                    </div>
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('video_column_edit_page.col_sort')"
                  width="100px"
                  align="center"
                >
                  <template #default="{ rowIndex }">
                    {{
                      calculateCurrentIndex(
                        contentPage,
                        contentPageSize,
                        rowIndex
                      )
                    }}
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('video_column_edit_page.col_visit_view')"
                  width="150px"
                >
                  <template #default="{ rowData }">
                    {{ rowData.viewerCount || 0 }} /
                    {{ rowData.viewCount || 0 }}
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('video_column_edit_page.col_added_time')"
                  width="180px"
                >
                  <template #default="{ rowData }">
                    {{ formatDate(rowData.updateTime) }}
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  key="operation"
                  :title="t('video_column_edit_page.col_actions')"
                  fixed="right"
                  width="110px"
                  type="operation"
                >
                  <template #default="{ rowData }">
                    <cuplayer-button
                      link-btn
                      type="operate"
                      @click="handleSortContent(rowData)"
                    >
                      {{ t('video_column_edit_page.btn_sort') }}
                    </cuplayer-button>
                    <cuplayer-button
                      link-btn
                      type="operate"
                      @click="handleRemoveContent(rowData)"
                    >
                      {{ t('video_column_edit_page.btn_remove') }}
                    </cuplayer-button>
                  </template>
                </pwc-table-column>
              </pwc-table>

              <div class="table-footer">
                <div class="batch-actions">
                  <span class="selected-count">
                    {{
                      t('video_column_edit_page.selected_count', {
                        count: contentSelection.length
                      })
                    }}
                  </span>
                  <plv-button
                    type="cancel"
                    :disabled="!contentSelection.length"
                    @click="handleBatchRemoveContent"
                  >
                    {{ t('video_column_edit_page.btn_delete') }}
                  </plv-button>
                </div>
                <div class="pagination-container">
                  <plv-config-provider :locale="polyvPaginationLocale">
                    <plv-pagination
                      v-model="contentPage"
                      :page-size.sync="contentPageSize"
                      :total-record="contentTotal"
                      :layout="[
                        'prev',
                        'pager',
                        'next',
                        'total',
                        'sizes',
                        'jumper'
                      ]"
                      :page-sizes="[10, 20, 50]"
                      @currentChange="fetchContentList"
                      @pageSizeChange="handleContentSizeChange"
                    />
                  </plv-config-provider>
                </div>
              </div>
            </div>

            <!-- Subscription Record Tab -->
            <div v-if="activeTab === 'subscription'" class="tab-content">
              <pwc-table
                key="viewer-table"
                v-loading="viewerLoading"
                :data="viewerList"
                class="viewer-table"
                :collapse-color="false"
              >
                <pwc-table-column
                  :title="t('video_column_edit_page.col_sub_user')"
                  min-width="250px"
                >
                  <template #default="{ rowData }">
                    <div class="user-info" @click="handleViewUser(rowData)">
                      <img class="avatar" :src="rowData.avatar" alt="" />
                      <div class="meta">
                        <div class="nickname">
                          {{ rowData.realName || rowData.nickname }}
                        </div>
                        <div class="openid">
                          {{ t('video_column_edit_page.wx_openid')
                          }}{{ rowData.wechatOpenId }}
                        </div>
                      </div>
                    </div>
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('video_column_edit_page.col_sub_time')"
                  width="180px"
                >
                  <template #default="{ rowData }">
                    {{ formatDate(rowData.subscribeAt) }}
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('video_column_edit_page.col_watch_count')"
                  width="150px"
                >
                  <template #default="{ rowData }">
                    {{ rowData.videoCount || 0 }}
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('video_column_edit_page.col_actions')"
                  width="100px"
                  fixed="right"
                >
                  <template #default="{ rowData }">
                    <cuplayer-button
                      link-btn
                      type="operate"
                      @click="handleViewUser(rowData)"
                    >
                      {{ t('video_column_edit_page.btn_view') }}
                    </cuplayer-button>
                  </template>
                </pwc-table-column>
              </pwc-table>

              <div
                class="pagination-container"
                style="
                  display: flex;
                  justify-content: flex-end;
                  margin-top: 24px;
                "
              >
                <plv-config-provider :locale="polyvPaginationLocale">
                  <plv-pagination
                    v-model="viewerPage"
                    :page-size.sync="viewerPageSize"
                    :total-record="viewerTotal"
                    :layout="[
                      'prev',
                      'pager',
                      'next',
                      'total',
                      'sizes',
                      'jumper'
                    ]"
                    :page-sizes="[10, 20, 50]"
                    @currentChange="fetchViewerList"
                    @pageSizeChange="handleViewerSizeChange"
                  />
                </plv-config-provider>
              </div>
            </div>

            <!-- Collection Records Tab -->
            <div v-if="activeTab === 'collection'" class="tab-content">
              <div class="collection-tab-toolbar">
                <div class="collection-tab-filters">
                  <plv-input
                    v-model="formRecordKeyword"
                    :placeholder="
                      t('video_column_edit_page.collection_search_placeholder')
                    "
                    class="search-input"
                    suffix-icon="search"
                    @keyup.enter="fetchFormRecords"
                    @change="fetchFormRecords"
                  />
                  <plv-select
                    v-model="formRecordStatusFilter"
                    class="status-filter-select"
                    :placeholder="
                      t('video_column_edit_page.collection_status_placeholder')
                    "
                    :options="formRecordStatusOptions"
                    clearable
                    @change="handleFormRecordStatusChange"
                  />
                </div>
                <span class="go-review-wrap">
                  <cuplayer-button type="operate" @click="handleGoReview">
                    {{ t('video_column_edit_page.btn_go_review') }}
                  </cuplayer-button>
                  <span
                    v-if="pendingReviewCount > 0"
                    class="pending-review-badge"
                  >
                    {{ pendingReviewCount > 99 ? '99+' : pendingReviewCount }}
                  </span>
                </span>
              </div>
              <pwc-table
                key="collection-table"
                v-loading="formRecordsLoading"
                :data="formRecords"
                class="collection-table"
                :collapse-color="false"
              >
                <pwc-table-column
                  :title="t('video_column_edit_page.col_user_info')"
                  min-width="250px"
                >
                  <template #default="{ rowData }">
                    <div class="user-info">
                      <img
                        class="avatar"
                        :src="rowData.viewer?.avatar || defaultAvatar"
                        alt=""
                      />
                      <div class="meta">
                        <div class="nickname">
                          {{
                            rowData.viewer?.realName ||
                            rowData.viewer?.nickname ||
                            '-'
                          }}
                        </div>
                        <div class="openid">
                          {{ t('video_column_edit_page.wx_openid')
                          }}{{ rowData.viewer?.weixinOpenId || '-' }}
                        </div>
                      </div>
                    </div>
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('video_column_edit_page.col_submit_time')"
                  width="180px"
                >
                  <template #default="{ rowData }">
                    {{ formatDate(rowData.created_at) }}
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('video_column_edit_page.col_review_status')"
                  width="120px"
                >
                  <template #default="{ rowData }">
                    <div class="review-status-cell">
                      <span
                        class="status-dot"
                        :style="{
                          background: getReviewStatusColor(rowData.status)
                        }"
                      ></span>
                      {{ getReviewStatusLabel(rowData.status) }}
                    </div>
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('video_column_edit_page.col_actions')"
                  width="100px"
                  fixed="right"
                >
                  <template #default="{ rowData }">
                    <cuplayer-button
                      link-btn
                      type="operate"
                      @click="handleViewCollectionDetail(rowData)"
                    >
                      {{ t('video_column_edit_page.btn_detail') }}
                    </cuplayer-button>
                  </template>
                </pwc-table-column>
              </pwc-table>

              <div
                class="pagination-container"
                style="
                  display: flex;
                  justify-content: flex-end;
                  margin-top: 24px;
                "
              >
                <plv-config-provider :locale="polyvPaginationLocale">
                  <plv-pagination
                    v-model="formRecordsPage"
                    :page-size.sync="formRecordsPageSize"
                    :total-record="formRecordsTotal"
                    :layout="[
                      'prev',
                      'pager',
                      'next',
                      'total',
                      'sizes',
                      'jumper'
                    ]"
                    :page-sizes="[10, 20, 50]"
                    @currentChange="fetchFormRecords"
                    @pageSizeChange="handleFormRecordsSizeChange"
                  />
                </plv-config-provider>
              </div>
            </div>
            <!-- Learning Material Tab（PQYO-23574 / D5）：开关 + 列表 + 选择弹窗，改动即时保存 -->
            <div v-if="activeTab === 'learningMaterial'" class="tab-content">
              <learning-material-tab :column-id="String(columnId)" />
            </div>
          </div>
        </div>
      </div>
    </secure-page-panel>

    <!-- 视频选择弹窗（素材库） -->
    <add-content-dialog
      :visible="showVideoSelectDialog"
      mode="pick-videos"
      :excluded-video-ids="excludedVideoIds"
      @pick-videos="handleVideoSelect"
      @update:visible="showVideoSelectDialog = $event"
    />

    <plv-dialog
      v-model="showSortDialog"
      :title="t('video_column_edit_page.sort_dialog_title')"
      width="360px"
      append-to-body
      @close="resetSortDialog"
    >
      <div class="sort-dialog-body">
        <plv-input
          v-model="sortDialogForm.newIndex"
          :placeholder="t('video_column_edit_page.sort_placeholder')"
          type="number"
          min="1"
        />
      </div>
      <template #footer>
        <div class="dialog-footer">
          <cuplayer-button
            type="cancel"
            class="cancel-button"
            @click="handleSortCancel"
          >
            {{ t('video_column_edit_page.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="normal"
            class="confirm-button"
            @click="handleSortConfirm"
          >
            {{ t('video_column_edit_page.btn_confirm') }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>

    <!-- 创建成功弹窗 -->
    <plv-dialog
      v-model="showCreatedDialog"
      width="420px"
      :show-close="true"
      :close-on-click-modal="false"
      class="create-success-dialog"
    >
      <div class="success-content">
        <div class="icon-wrapper">
          <plv-icon name="success" class="success-icon" />
          <span class="success-title">
            {{ t('video_column_edit_page.create_success') }}
          </span>
        </div>
        <div class="success-desc">
          {{ t('video_column_edit_page.create_success_desc') }}
        </div>
        <div class="success-actions">
          <cuplayer-button
            class="action-btn"
            @click="handleCancelCreatedDialog"
          >
            {{ t('video_column_edit_page.btn_not_now') }}
          </cuplayer-button>
          <cuplayer-button
            type="new"
            class="action-btn"
            @click="handleAddContentFromDialog"
          >
            {{ t('video_column_edit_page.btn_add_content') }}
          </cuplayer-button>
        </div>
      </div>
    </plv-dialog>

    <!-- 生成二维码 -->
    <plv-dialog
      v-model="qrcodeDialog"
      width="1100px"
      :title="t('video_column_edit_page.qrcode_title')"
    >
      <cp-qr-code v-if="previewUrl" :url="previewUrl"></cp-qr-code>
    </plv-dialog>

    <!-- 移除视频确认弹窗 -->
    <plv-dialog
      v-model="showRemoveConfirmDialog"
      :title="t('video_column_edit_page.remove_title')"
      width="400px"
      append-to-body
    >
      <div class="remove-confirm-body">
        <div class="confirm-message">
          {{
            t('video_column_edit_page.remove_confirm_single', {
              title: currentRemoveVideoTitle
            })
          }}
        </div>
      </div>
      <template #footer>
        <div class="dialog-footer">
          <cuplayer-button
            type="cancel"
            class="cancel-button"
            @click="showRemoveConfirmDialog = false"
          >
            {{ t('video_column_edit_page.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="delete"
            class="confirm-button"
            @click="confirmRemoveVideo"
          >
            {{ t('video_column_edit_page.btn_remove_confirm') }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>

    <!-- 批量移除视频确认弹窗 -->
    <plv-dialog
      v-model="showBatchRemoveConfirmDialog"
      :title="t('video_column_edit_page.remove_batch_title')"
      width="400px"
      append-to-body
    >
      <div class="remove-confirm-body">
        <div class="confirm-message">
          {{ t('video_column_edit_page.remove_batch_prefix') }}
          <span class="selected-count">{{ contentSelection.length }}</span>
          {{ t('video_column_edit_page.remove_batch_suffix') }}
        </div>
        <div class="confirm-warning">
          {{ t('video_column_edit_page.remove_batch_tip') }}
        </div>
      </div>
      <template #footer>
        <div class="dialog-footer">
          <cuplayer-button
            type="cancel"
            class="cancel-button"
            @click="showBatchRemoveConfirmDialog = false"
          >
            {{ t('video_column_edit_page.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="delete"
            class="confirm-button"
            @click="confirmBatchRemoveVideo"
          >
            {{ t('video_column_edit_page.btn_remove_batch_confirm') }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>

    <!-- 视频预览弹窗 -->
    <video-preview-dialog
      :value="previewVisible"
      :video="targetVideoForPreview"
      @input="previewVisible = $event"
      @edit="handleEditFromPreview"
    ></video-preview-dialog>
  </div>
</template>

<script lang="ts" setup>
import { ref, onMounted, watch, computed, nextTick } from 'vue';
import { useRoute, useRouter } from '@/hooks/use-router';
import {
  getVideoColumnDetailApi,
  getVideoColumnStatisticsApi,
  getVideoColumnVideosApi,
  getVideoColumnViewersApi,
  addVideosToColumnApi,
  removeVideosFromColumnApi,
  changeVideoOrderApi,
  type VideoColumnItem,
  type VideoColumnStatistics,
  type VideoColumnVideoItem,
  type VideoColumnViewerItem,
  type AddVideosToColumnParams
} from '@/apis/video-column';
import {
  Icon as PlvIcon,
  Button as PlvButton,
  Input as PlvInput,
  Select as PlvSelect,
  Dialog as PlvDialog,
  ConfigProvider as PlvConfigProvider,
  Pagination as PlvPagination,
  Checkbox as PlvCheckbox,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import CuplayerBreadcrumb from '@/components/breadcrumb.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import AddContentDialog, {
  type AddContentPickVideosPayload
} from '@/pages/user-video-category/add-content-dialog.vue';
import CpQrCode from '@/pages/secure-video/qr-code/index.vue';
import { appendQrcodeEntryParam } from '@/utils/qrcode-entry';
import { buildColumnShareUrl } from '@/utils/resolveWatchShareBaseUrl';
import VideoPreviewDialog from '@/pages/secure-video/video-preview/indev.vue';
import LearningMaterialTab from '@/pages/video-column/components/learning-material-tab.vue';
import { getVideoId } from '@/tools/common';
import { calculateCurrentIndex } from '@/tools/videoOrder';
import type { GetVideoListItem } from '@/types/secure-video';
import { PwcTable, PwcTableColumn } from '@polyv/vue-components';
import { getColumnFormRecordsApi } from '@/apis/column-form-template';
import {
  REVIEW_STATUS_COLOR,
  type ViewerFormRecord,
  type FormRecordStatus
} from '@/types/column-form-template';
import { defaultAvatar } from '@/utils/const';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

const route = useRoute();

const router = useRouter();
const { t } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();
const columnId = route.params.id;

// State
const activeTab = ref<
  'content' | 'subscription' | 'collection' | 'learningMaterial'
>('content');
const columnLoading = ref(false);
const columnInfo = ref<Partial<VideoColumnItem>>({});
const showPassword = ref(false); // 控制密码显示/隐藏

// Remove video confirmation dialog
const showRemoveConfirmDialog = ref(false);
const currentRemoveVideo = ref<VideoColumnVideoItem | null>(null);

// Batch remove confirmation dialog
const showBatchRemoveConfirmDialog = ref(false);

// Statistics
const statsLoading = ref(false);
const statistics = ref<Partial<VideoColumnStatistics>>({});

// Content List
const contentLoading = ref(false);
const contentList = ref<VideoColumnVideoItem[]>([]);
const contentTotal = ref(0);
const contentPage = ref(1);
const contentPageSize = ref(10);
const contentSearchKeyword = ref('');
const contentSelection = ref<string[]>([]);

// Viewer List
const viewerLoading = ref(false);
const viewerList = ref<VideoColumnViewerItem[]>([]);
const viewerTotal = ref(0);
const viewerPage = ref(1);
const viewerPageSize = ref(10);
const viewerSearchKeyword = ref('');

// Form Records (Collection)
const formRecordsLoading = ref(false);
const formRecords = ref<ViewerFormRecord[]>([]);
const formRecordsTotal = ref(0);
const pendingReviewCount = ref(0);
const formRecordsPage = ref(1);
const formRecordsPageSize = ref(10);
const formRecordKeyword = ref('');
const formRecordStatusFilter = ref<FormRecordStatus | ''>('');

const formRecordStatusOptions: {
  label: string;
  value: FormRecordStatus | '';
}[] = [
  { label: t('video_column_edit_page.review_all'), value: '' },
  { label: t('video_column_edit_page.review_pending'), value: 0 },
  { label: t('video_column_edit_page.review_passed'), value: 1 },
  { label: t('video_column_edit_page.review_rejected'), value: 2 }
];

// Sort dialog
const showSortDialog = ref(false);
const sortDialogForm = ref<{
  videoId: string;
  currentIndex: number;
  newIndex: number | string;
}>({
  videoId: '',
  currentIndex: 1,
  newIndex: 1
});

// Video Select Dialog
const showVideoSelectDialog = ref(false);
const excludedVideoIds = ref<string[]>([]);

// Success Dialog
const showCreatedDialog = ref(false);

// QR Code Dialog
const qrcodeDialog = ref(false);
const qrcodeColumnUrl = ref('');

// 监听对话框关闭，重置URL
watch(qrcodeDialog, (newVal) => {
  if (!newVal) {
    // 对话框关闭时重置URL，确保下次打开时二维码组件重新渲染
    qrcodeColumnUrl.value = '';
  }
});

// 视频预览
const previewVisible = ref(false);
const targetVideoForPreview = ref<GetVideoListItem | undefined>(undefined);

const previewUrl = computed(() => {
  return qrcodeColumnUrl.value;
});

const currentRemoveVideoTitle = computed(() => {
  return currentRemoveVideo.value?.title || '';
});

const collectedInfoCount = computed(() => {
  return statistics.value.formRecordCount ?? formRecordsTotal.value;
});

// Methods
const formatDate = (dateString?: string) => {
  if (!dateString) return '-';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
};

const fetchColumnInfo = async () => {
  try {
    columnLoading.value = true;
    const res = await getVideoColumnDetailApi(columnId);
    columnInfo.value = res;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e);
  } finally {
    columnLoading.value = false;
  }
};

const fetchStatistics = async () => {
  try {
    statsLoading.value = true;
    const res = await getVideoColumnStatisticsApi(columnId);
    statistics.value = res;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e);
  } finally {
    statsLoading.value = false;
  }
};

const fetchContentList = async () => {
  try {
    contentLoading.value = true;
    const res = await getVideoColumnVideosApi(columnId, {
      page: contentPage.value,
      pageSize: contentPageSize.value,
      keyword: contentSearchKeyword.value
    });
    contentList.value = res.list || [];
    contentTotal.value = res.total || 0;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e);
  } finally {
    contentLoading.value = false;
  }
};

const fetchViewerList = async () => {
  try {
    viewerLoading.value = true;
    const res = await getVideoColumnViewersApi(columnId, {
      page: viewerPage.value,
      pageSize: viewerPageSize.value,
      keyword: viewerSearchKeyword.value
    });
    viewerList.value = res.list || [];
    viewerTotal.value = res.total || 0;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e);
  } finally {
    viewerLoading.value = false;
  }
};

const fetchFormRecords = async () => {
  formRecordsLoading.value = true;
  try {
    const res = await getColumnFormRecordsApi(columnId, {
      page: formRecordsPage.value,
      pageSize: formRecordsPageSize.value,
      keyword: formRecordKeyword.value || undefined,
      status:
        formRecordStatusFilter.value === ''
          ? undefined
          : formRecordStatusFilter.value
    });
    formRecords.value = res.list || [];
    formRecordsTotal.value = res.total || 0;
    pendingReviewCount.value = res.pendingReviewCount ?? 0;
  } catch {
    formRecords.value = [];
  } finally {
    formRecordsLoading.value = false;
  }
};

const handleFormRecordStatusChange = () => {
  formRecordsPage.value = 1;
  fetchFormRecords();
};

const handleFormRecordsSizeChange = (size: number) => {
  formRecordsPageSize.value = size;
  formRecordsPage.value = 1;
  fetchFormRecords();
};

function getReviewStatusLabel(status: number) {
  const k = status as FormRecordStatus;
  const key = `video_column_review_status.s${k}` as const;
  const text = t(key);
  return text === key ? '-' : text;
}

function getReviewStatusColor(status: number) {
  return REVIEW_STATUS_COLOR[status as FormRecordStatus] || '#E2E8F0';
}

const handleGoReview = () => {
  router.push(`/secure/user-messages/review/${columnId}`);
};

const handleViewCollectionDetail = (record: ViewerFormRecord) => {
  router.push(`/secure/user-messages/collection-detail/${record.id}`);
};

const handleContentSizeChange = (size: number) => {
  contentPageSize.value = size;
  contentPage.value = 1;
  fetchContentList();
};

const handleViewerSizeChange = (size: number) => {
  viewerPageSize.value = size;
  viewerPage.value = 1;
  fetchViewerList();
};

const handleEditColumn = () => {
  router.push(`/secure/video-column/create/${columnId}`);
};

const handleShareColumn = async () => {
  // 检查专栏是否已上架
  if (columnInfo.value.shelfStatus !== 1) {
    Toast.warning(t('video_column_edit_page.toast_not_shelf'));
    return;
  }

  qrcodeDialog.value = true;
  qrcodeColumnUrl.value = appendQrcodeEntryParam(
    await buildColumnShareUrl(columnInfo.value.rid)
  );

  // 等待对话框渲染完成
  await nextTick();
};

// 检查单个视频是否被选中
const isContentSelected = (videoPoolId: string) => {
  return contentSelection.value.includes(videoPoolId);
};

// 切换单个视频的选择状态
const toggleContentSelection = (videoPoolId: string, checked: boolean) => {
  if (checked) {
    if (!contentSelection.value.includes(videoPoolId)) {
      contentSelection.value.push(videoPoolId);
    }
  } else {
    const index = contentSelection.value.indexOf(videoPoolId);
    if (index > -1) {
      contentSelection.value.splice(index, 1);
    }
  }
};

// 处理单个视频复选框变化
const handleContentCheckboxChange = (videoPoolId: string, checked: boolean) => {
  toggleContentSelection(videoPoolId, checked);
};

// 检查是否全部选中
const isAllContentSelected = computed(() => {
  if (!contentList.value.length) return false;
  return contentList.value.every((item) =>
    contentSelection.value.includes(item.videoPoolId)
  );
});

// 全选/取消全选
const handleSelectAllContent = (checked: boolean) => {
  if (checked) {
    // 添加当前页所有视频
    contentList.value.forEach((item) => {
      if (!contentSelection.value.includes(item.videoPoolId)) {
        contentSelection.value.push(item.videoPoolId);
      }
    });
  } else {
    // 移除当前页所有视频
    const currentPageIds = contentList.value.map((item) => item.videoPoolId);
    contentSelection.value = contentSelection.value.filter(
      (id) => !currentPageIds.includes(id)
    );
  }
};

const handleBatchRemoveContent = () => {
  if (!contentSelection.value.length) {
    Toast.warning(t('video_column_edit_page.toast_select_remove'));
    return;
  }
  showBatchRemoveConfirmDialog.value = true;
};

const confirmBatchRemoveVideo = async () => {
  if (!contentSelection.value.length) {
    return;
  }

  try {
    const videoIds = contentSelection.value.map((videoPoolId) =>
      getVideoId(videoPoolId)
    );

    await removeVideosFromColumnApi(columnId as string, {
      vids: videoIds
    });

    Toast.success(
      t('video_column_edit_page.toast_remove_batch_ok', {
        count: contentSelection.value.length
      })
    );
    contentSelection.value = [];

    // 重新加载视频列表
    await fetchContentList();
  } catch (error) {
    Toast.error(t('video_column_edit_page.toast_remove_fail'));
  } finally {
    showBatchRemoveConfirmDialog.value = false;
  }
};

// 打开视频选择弹窗
const handleAddContent = () => {
  // 获取已添加的视频ID列表，用于排除
  excludedVideoIds.value = contentList.value.map((item) =>
    getVideoId(item.videoPoolId)
  );
  showVideoSelectDialog.value = true;
};

const handleAddContentFromDialog = () => {
  showCreatedDialog.value = false;
  handleAddContent();
};

const handleCancelCreatedDialog = () => {
  showCreatedDialog.value = false;
  router.push('/secure/video-column');
};

// 处理视频选择确认
const handleVideoSelect = async (payload: AddContentPickVideosPayload) => {
  const videoIds = payload.videoPoolIds;
  if (videoIds.length === 0) {
    Toast.warning(t('video_column_edit_page.toast_select_add'));
    return;
  }

  // 过滤掉已经添加过的视频，只保留新选择的视频
  const newSelectedVideos = videoIds.filter(
    (videoId) => !excludedVideoIds.value?.includes(videoId)
  );

  if (newSelectedVideos.length === 0) {
    Toast.warning(t('video_column_edit_page.toast_no_new_video'));
    showVideoSelectDialog.value = false;
    return;
  }

  try {
    const data: AddVideosToColumnParams = {
      columnId: columnId as string,
      vids: newSelectedVideos
    };

    await addVideosToColumnApi(data);

    Toast.success(
      t('video_column_edit_page.toast_add_ok', {
        count: newSelectedVideos.length
      })
    );
    showVideoSelectDialog.value = false;

    // 重新加载视频列表
    await fetchContentList();
  } catch (error) {
    Toast.error(t('video_column_edit_page.toast_add_fail'));
  }
};

const handleSortContent = (row: VideoColumnVideoItem) => {
  const listIndex = contentList.value.findIndex(
    (item) => item.videoPoolId === row.videoPoolId
  );

  const currentIndex = calculateCurrentIndex(
    contentPage.value,
    contentPageSize.value,
    listIndex
  );

  if (currentIndex < 1) {
    Toast.error(t('video_column_edit_page.toast_sort_position_fail'));
    return;
  }

  sortDialogForm.value = {
    videoId: getVideoId(row.videoPoolId),
    currentIndex,
    newIndex: currentIndex
  };
  showSortDialog.value = true;
};

const resetSortDialog = () => {
  sortDialogForm.value = {
    videoId: '',
    currentIndex: 1,
    newIndex: 1
  };
};

const handleSortCancel = () => {
  showSortDialog.value = false;
};

const handleSortConfirm = async () => {
  const { currentIndex } = sortDialogForm.value;
  const newIndex = Number(sortDialogForm.value.newIndex);

  if (!Number.isInteger(newIndex) || newIndex <= 0) {
    Toast.warning(t('video_column_edit_page.toast_sort_invalid'));
    return;
  }

  try {
    await changeVideoOrderApi(columnId as string, {
      currentIndex,
      newIndex
    });
    Toast.success(t('video_column_edit_page.toast_sort_ok'));
    showSortDialog.value = false;
    resetSortDialog();
    await fetchContentList();
  } catch (error) {
    Toast.error(t('video_column_edit_page.toast_sort_fail'));
  }
};

const handleRemoveContent = (row: VideoColumnVideoItem) => {
  currentRemoveVideo.value = row;
  showRemoveConfirmDialog.value = true;
};

const confirmRemoveVideo = async () => {
  if (!currentRemoveVideo.value) {
    return;
  }

  try {
    const videoId = getVideoId(currentRemoveVideo.value.videoPoolId);

    await removeVideosFromColumnApi(columnId as string, {
      vids: [videoId]
    });

    Toast.success(t('video_column_edit_page.toast_remove_ok'));

    // 重新加载视频列表
    await fetchContentList();
  } catch (error) {
    Toast.error(t('video_column_edit_page.toast_remove_fail'));
  } finally {
    showRemoveConfirmDialog.value = false;
    currentRemoveVideo.value = null;
  }
};

const getContentRowKey = (row: VideoColumnVideoItem) => row.videoPoolId;

const handleViewUser = (row: VideoColumnViewerItem) => {
  router.push(`/secure/user/detail/${row.viewerId}`);
};

const subscriberIdentity = (row: VideoColumnViewerItem) => {
  if (row.phone) {
    return row.phone;
  }
  if (row.email) {
    return row.email;
  }
  if (row.wechatOpenId) {
    return `${t('video_column_edit_page.wx_openid')}${row.wechatOpenId}`;
  }
  return '';
};

// 处理视频预览
const handlePreviewVideo = (row: VideoColumnVideoItem) => {
  // 将 VideoColumnVideoItem 转换为 GetVideoListItem 格式
  const videoForPreview: GetVideoListItem = {
    video_pool_id: row.videoPoolId,
    title: row.title,
    describ: row.describ,
    cataid: '',
    catatree: '',
    userid: '',
    tag: '',
    publish_url: '',
    adminid: '',
    lmodify: '',
    ptime: '',
    times: '',
    digg: '',
    status: row.status,
    field1: '',
    field2: '',
    ordertime: 0,
    size: '',
    storage_type: '',
    ext: {
      title: row.title,
      intro: row.describ,
      duration: row.durationFormatted,
      baseviewers: row.viewerCount || 0,
      baselikes: 0,
      logoimage: row.coverImage || ''
    } as GetVideoListItem['ext']
  };
  targetVideoForPreview.value = videoForPreview;
  previewVisible.value = true;
};

// 从预览弹窗编辑视频
const handleEditFromPreview = (video: GetVideoListItem) => {
  router.push(`/secure/video/edit/${video.video_pool_id}`);
};

// 处理tab参数
const handleTabFromQuery = () => {
  const tabFromQuery = route.query.tab as string;
  if (tabFromQuery) {
    if (tabFromQuery === 'subscribe') {
      activeTab.value = 'subscription';
    } else if (tabFromQuery === 'content') {
      activeTab.value = 'content';
    } else if (tabFromQuery === 'collection') {
      activeTab.value = 'collection';
    } else if (tabFromQuery === 'learningMaterial') {
      activeTab.value = 'learningMaterial';
    }
  }
};

watch(activeTab, (newTab) => {
  if (newTab === 'content') {
    fetchContentList();
  } else if (newTab === 'subscription') {
    fetchViewerList();
  } else if (newTab === 'collection') {
    fetchFormRecords();
  }
});

// 监听query参数变化
watch(
  () => route.query.tab,
  () => {
    handleTabFromQuery();
  }
);

onMounted(() => {
  // eslint-disable-next-line no-console
  console.log('Edit page mounted, query:', route.query);

  // 处理tab参数
  handleTabFromQuery();

  if (
    route.query.created === 'true' ||
    localStorage.getItem('video_column_created') === 'true'
  ) {
    showCreatedDialog.value = true;
    localStorage.removeItem('video_column_created');
  }

  // 加载基础数据
  fetchColumnInfo();
  fetchStatistics();

  // 如果当前是content标签，加载内容列表（watch不会触发，因为activeTab默认就是content）
  if (activeTab.value === 'content') {
    fetchContentList();
  }
});
</script>

<style lang="scss" scoped>
.video-column-edit-page {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background-color: #F8FAFC;
}

/* 与 video-column/index、user-messages/detail 一致：面板 overflow:hidden 时由内部区域滚动 */
.video-column-edit-page :deep(.secure-page-panel) {
  flex: 1;
  min-height: 0;
}

.page-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.column-info-card {
  background: #FFFFFF;
  padding: 24px;
  border-radius: 4px;
  display: flex;
  justify-content: space-between;
  margin-bottom: 24px;
  position: relative;

  .card-header {
    position: absolute;
    top: 24px;
    right: 24px;

    .actions {
      display: flex;
      gap: 8px;

      .icon-btn {
        padding: 4px;
        color: #475569;

        &:hover {
          color: #0F766E;
        }
      }
    }
  }

  .info-left {
    display: flex;
    gap: 24px;
    flex: 1;

    .cover {
      width: 240px;
      height: 135px;
      border-radius: 4px;
      overflow: hidden;
      background-color: #F8FAFC;
      flex-shrink: 0;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .cover-placeholder {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #64748B;
        font-size: 48px;
      }
    }

    .details {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 8px;

      .title-row {
        display: flex;
        align-items: center;
        gap: 8px;
        line-height: 24px;

        .title {
          font-size: 16px;
          font-weight: 500;
          color: #172554;
          margin: 0;
        }
      }

      .desc {
        font-size: 14px;
        color: #475569;
        line-height: 22px;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .meta-row {
        display: flex;
        gap: 24px;
        font-size: 13px;
        color: #64748B;

        .password {
          font-size: 14px;
          .meta-item-label {
            color: #DC2626;
          }
          .meta-item-value {
            color: #64748B;
          }
          .password-visibility-btn {
            margin-left: 8px;
            padding: 0;
            border: 0;
            background: transparent;
            color: inherit;
            cursor: pointer;
            line-height: 1;
          }
        }
      }

      .column-meta-row {
        margin-top: 12px;
        font-size: 14px;
        .meta-item-label {
          color: #64748B;
        }
        .meta-item-value {
          color: #475569;
        }
      }
    }
  }

  .info-right {
    display: flex;
    align-items: flex-end;
    font-size: 13px;
    color: #64748B;
    padding-bottom: 4px;

    .divider {
      margin: 0 8px;
      color: #F1F5F9;
    }
  }
}

.stats-and-content-container {
  background: #FFFFFF;
  border-radius: 4px;
  padding: 24px;
  margin-bottom: 24px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: #172554;
  margin-bottom: 16px;
  padding-left: 12px;
  border-left: 4px solid #0F766E;
  line-height: 1;
}

.statistics-row {
  display: flex;
  gap: 24px;
  margin-bottom: 32px;

  .stat-card {
    flex: 1;
    height: 94px;
    background: #F8FAFC;
    padding: 16px 20px;
    border-radius: 4px;

    .label {
      font-size: 14px;
      color: #475569;
      margin-bottom: 8px;
      line-height: 22px;
    }

    .value {
      font-size: 32px;
      font-weight: 600;
      color: #172554;
      font-family: D-DIN-PRO-Regular, sans-serif;
      line-height: 32px;
    }
  }
}

.tabs-container {
  .tab-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;

    .tab-buttons {
      display: flex;
      background: #F8FAFC;
      padding: 4px;
      border-radius: 4px;
      display: inline-flex;

      .tab-btn {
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

    .tab-header-actions {
      display: flex;
      gap: 12px;
      align-items: center;

      .search-input {
        width: 240px;
        height: 32px;

        :deep(.plv-input__main) {
          height: 32px;
          line-height: 32px;
        }
      }
    }
  }

  .table-header {
    display: flex;
    justify-content: space-between;
    align-items: center;

    .table-header-actions {
      display: flex;
      gap: 12px;
      align-items: center;
    }
  }

  .table-footer {
    margin-top: 24px;
    display: flex;
    justify-content: space-between;
    align-items: center;

    .batch-actions {
      display: flex;
      gap: 12px;
      align-items: center;

      .selected-count {
        font-size: 14px;
        color: #475569;
        line-height: 14px;
        padding: 6px 12px;
      }
    }

    .pagination-container {
      display: flex;
      justify-content: flex-end;
    }
  }
}

.video-info {
  display: flex;
  align-items: flex-start;
  cursor: pointer;

  .cover {
    width: 120px;
    height: 68px;
    margin-right: 12px;
    position: relative;
    border-radius: 4px;
    overflow: hidden;
    flex-shrink: 0;
    background: #F8FAFC;
    transition: opacity 0.2s;

    &:hover {
      opacity: 0.8;
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .duration {
      position: absolute;
      right: 4px;
      bottom: 4px;
      background: rgba(11, 18, 32, 0.6);
      color: #FFFFFF;
      font-size: 12px;
      padding: 0 4px;
      border-radius: 2px;
    }
  }

  .meta {
    flex: 1;
    overflow: hidden;

    .title {
      font-size: 14px;
      color: #172554;
      margin-bottom: 8px;
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .desc {
      font-size: 12px;
      color: #64748B;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
}

.user-info {
  display: flex;
  align-items: center;
  cursor: pointer;

  .avatar {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    margin-right: 12px;
    background: #F8FAFC;
  }

  .meta {
    .nickname {
      font-size: 14px;
      color: #172554;
      margin-bottom: 4px;
    }

    .openid {
      font-size: 12px;
      color: #64748B;
    }
  }
}

.sort-dialog-body {
  padding: 8px 4px 0;

  .label {
    margin-bottom: 8px;
    font-size: 14px;
    color: #475569;
  }

  .plv-input {
    width: 100%;
  }
}

.remove-confirm-body {
  padding: 20px 4px 8px;

  .confirm-message {
    font-size: 14px;
    color: #172554;
    line-height: 1.5;
    margin-bottom: 12px;

    .video-title {
      font-weight: 600;
      color: #0F766E;
    }

    .selected-count {
      font-weight: 600;
      color: #DC2626;
    }
  }

  .confirm-warning {
    font-size: 12px;
    color: #DC2626;
    line-height: 1.5;
  }
}

.create-success-dialog {
  :deep(.plv-dialog__header) {
    display: none;
  }

  :deep(.plv-dialog__body) {
    padding: 32px 24px 24px;
  }
}

.success-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;

  .icon-wrapper {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;

    .success-icon {
      font-size: 22px;
      color: #0F766E;
    }

    .success-title {
      font-size: 18px;
      font-weight: 600;
      color: #172554;
    }
  }

  .success-desc {
    color: #475569;
    font-size: 14px;
    margin-bottom: 32px;
    line-height: 1.5;
  }

  .success-actions {
    display: flex;
    gap: 16px;
    justify-content: center;
    width: 100%;

    .action-btn {
      min-width: 96px;
    }
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
  width: 100%;

  .cancel-button {
    width: 88px;
    height: 32px;
  }

  .confirm-button {
    width: 88px;
    height: 32px;
  }
}

.share-icon {
  width: 16px;
  height: 16px;
  background-color: #475569;
  mask-image: url(@/assets/images/share.svg);
  -webkit-mask-image: url(@/assets/images/share.svg);
  mask-repeat: no-repeat;
  -webkit-mask-repeat: no-repeat;
  mask-size: contain;
  -webkit-mask-size: contain;
  transition: background-color 0.3s;
}

.icon-btn:hover .share-icon {
  background-color: #0F766E;
}

.collection-tab-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;

  .collection-tab-filters {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .search-input {
    width: 240px;
  }

  .status-filter-select {
    width: 120px;
  }

  .go-review-wrap {
    position: relative;
    display: inline-block;

    .pending-review-badge {
      position: absolute;
      top: -6px;
      right: -6px;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      font-size: 12px;
      line-height: 18px;
      color: #FFFFFF;
      text-align: center;
      background: #DC2626;
      border-radius: 9px;
      box-sizing: border-box;
    }
  }
}

.review-status-cell {
  display: flex;
  align-items: center;
  gap: 6px;

  .status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }
}
</style>
