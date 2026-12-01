<template>
  <div
    class="video-list-container"
    :class="{ 'video-list-container--embedded': hidePageTitleRow }"
  >
    <!-- 顶部操作栏 - 替换为slot -->
    <div v-if="!hidePageTitleRow" class="action-bar">
      <slot name="topActions"></slot>
    </div>

    <!-- 列表标题 -->
    <div v-if="!hidePageTitleRow" class="list-header">
      <h3>{{ displayListTitle }}</h3>
      <h3 class="category-video-count">{{ state.total }}</h3>
    </div>

    <!-- 视频列表表格 -->
    <div
      class="video-table"
      :class="{ 'video-table--hide-header': !showSelectAll || !state.videoList.length }"
    >
      <plv-table
        :data="state.videoList"
        :collapse-color="false"
        :show-header="true"
        :empty-text="t('video_select_dialog.empty')"
        :row-key="(rowData) => rowData.video_pool_id"
        align="left"
      >
        <plv-table-column width="40">
          <template v-if="showSelectAll" #header="{ rowData }">
            <div class="col-checkbox">
              <plv-checkbox
                v-model="state.selectAll"
                @change="handleSelectAll"
              >
                <span class="mobile-select-all">{{ t('video_list.select_all') }}</span>
              </plv-checkbox>
            </div>
          </template>
          <template #default="{ rowData }">
            <div class="col-checkbox">
              <plv-checkbox
                :checked="getVideoChecked(rowData.video_pool_id)"
                @change="
                  (checked) =>
                    toggleVideoSelection(rowData.video_pool_id, checked)
                "
              />
            </div>
          </template>
        </plv-table-column>
        <plv-table-column :title="t('video_list.col_thumb')" width="120">
          <template #default="{ rowData }">
            <div class="video-thumbnail">
              <img
                v-if="getVideoCover(rowData)"
                :src="getVideoCover(rowData)"
                :alt="rowData.title"
              />
            </div>
          </template>
        </plv-table-column>
        <plv-table-column :title="t('video_list.col_title')" min-width="200">
          <template #default="{ rowData }">
            <div class="video-info">
              <div class="title">{{ rowData.title }}</div>
              <div class="meta">
                <span class="duration">{{ rowData.ext.duration }}</span>
                <source-play-button
                  v-if="rowData.ext.keepsource === '1'"
                ></source-play-button>
                <span class="vid">
                  {{ getVideoId(rowData.video_pool_id) }}
                </span>
              </div>
            </div>
          </template>
        </plv-table-column>
        <plv-table-column :title="t('video_list.col_uploader')" width="80">
          <template #default="{ rowData }">
            <div class="col-item">{{ rowData.ext.childusername }}</div>
          </template>
        </plv-table-column>
        <plv-table-column :title="t('video_list.col_status')" width="100">
          <template #default="{ rowData }">
            <div class="video-review-state">
              <span class="col-item">
                {{ videoStatusLabel(rowData.status) }}
              </span>
              <button
                type="button"
                class="video-review-state__link"
                @click.stop="openReviewHistory(rowData)"
              >
                {{ t('video_audit_progress.view') }}
              </button>
            </div>
          </template>
        </plv-table-column>
        <plv-table-column :title="t('video_list.col_time')" width="150">
          <template #default="{ rowData }">
            <div class="col-item">{{ formatTime(rowData.ptime) }}</div>
          </template>
        </plv-table-column>
        <plv-table-column :title="t('video_list.col_size')" width="100">
          <template #default="{ rowData }">
            <div class="col-item">
              {{ formatBytes(Number(rowData.size)) }}
            </div>
          </template>
        </plv-table-column>
        <plv-table-column
          v-if="needActionColumn"
          :title="t('video_list.col_actions')"
          min-width="340"
        >
          <template #default="{ rowData }">
            <div class="col-actions">
              <cuplayer-button
                size="small"
                link-btn
                class="col-actions__btn"
                @click="onActionClick('edit', rowData)"
              >
                {{ t('video_list.edit') }}
              </cuplayer-button>
              <cuplayer-button
                size="small"
                link-btn
                class="col-actions__btn"
                @click="onActionClick('preview', rowData)"
              >
                {{ t('video_list.preview') }}
              </cuplayer-button>
              <cuplayer-button
                size="small"
                link-btn
                class="col-actions__btn"
                @click="onActionClick('qrCode', rowData)"
              >
                {{ t('video_list.gen_qr') }}
              </cuplayer-button>
              <plv-dropdown trigger="click">
                <cuplayer-button
                  type="operate"
                  size="small"
                  link-btn
                  class="more-btn"
                >
                  {{ t('video_list.more') }}
                  <plv-icon name="arrow-down" />
                </cuplayer-button>
                <template #dropdown>
                  <plv-dropdown-menu>
                    <plv-dropdown-item
                      command="permission"
                      @click="onActionClick('permission', rowData)"
                    >
                      {{ t('video_list.menu_watch_perm') }}
                    </plv-dropdown-item>
                    <plv-dropdown-item
                      command="antiRecord"
                      @click="onActionClick('antiRecord', rowData)"
                    >
                      {{ t('video_list.menu_anti_record') }}
                    </plv-dropdown-item>
                    <plv-dropdown-item
                      command="replace"
                      @click="onActionClick('replace', rowData)"
                    >
                      {{ t('video_list.menu_replace') }}
                    </plv-dropdown-item>
                    <plv-dropdown-item
                      command="rename"
                      @click="onActionClick('rename', rowData)"
                    >
                      {{ t('video_list.menu_rename') }}
                    </plv-dropdown-item>
                    <plv-dropdown-item
                      command="changeThumbnail"
                      @click="onActionClick('changeCover', rowData)"
                    >
                      {{ t('video_list.menu_thumb') }}
                    </plv-dropdown-item>
                    <plv-dropdown-item
                      command="embed"
                      @click="onActionClick('embed', rowData)"
                    >
                      {{ t('video_list.menu_embed') }}
                    </plv-dropdown-item>
                    <plv-dropdown-item
                      command="copyM3u8"
                      @click="onActionClick('copyM3u8', rowData)"
                    >
                      {{ t('video_list.menu_copy_m3u8') }}
                    </plv-dropdown-item>
                    <plv-dropdown-item
                      command="viewPage"
                      @click="onActionClick('viewPage', rowData)"
                    >
                      {{ t('video_list.menu_view_page') }}
                    </plv-dropdown-item>
                    <plv-dropdown-item
                      command="settings"
                      @click="onActionClick('settings', rowData)"
                    >
                      {{ t('video_list.menu_settings') }}
                    </plv-dropdown-item>
                  </plv-dropdown-menu>
                </template>
              </plv-dropdown>
            </div>
          </template>
        </plv-table-column>
      </plv-table>
    </div>

    <!-- 底部操作栏和分页器 -->
    <div class="bottom-controls">
      <div class="bottom-action-bar">
        <!-- 左下角操作按钮 - 替换为slot -->
        <slot name="bottomActions"></slot>

        <!-- 搜索视频 - 保留 -->
        <div class="search-wrapper">
          <plv-input
            v-model="state.searchKeyword"
            :placeholder="t('video_list.search_placeholder')"
            class="search-input"
            style="width: 200px"
            @enter="handleSearch"
          />
          <cuplayer-button
            class="search-btn"
            type="operate"
            :aria-label="t('video_list.search_placeholder')"
            @click="handleSearch"
          >
            <plv-icon icon="zoom-out" />
          </cuplayer-button>
        </div>
        <div class="bottom-controls-spacer"></div>
        <div class="pagination-wrapper" style="margin-top: 0">
          <plv-config-provider :locale="polyvPaginationLocale">
            <plv-pagination
              v-model="state.currentPage"
              :page-size.sync="state.pageSize"
              :total-record="state.total"
              :page-sizes="[25, 50, 100]"
              :layout="['prev', 'pager', 'next', 'total', 'sizes']"
              align="right"
              @currentChange="handlePageChange"
              @pageSizeChange="handleSizeChange"
            />
          </plv-config-provider>
        </div>
      </div>
    </div>

    <!-- 弹窗 -->
    <!-- 替换视频 -->
    <cp-replace-video
      v-model="replaceVisible"
      :video="targetVideo"
    ></cp-replace-video>

    <!-- 生成二维码 -->
    <plv-dialog
      v-if="targetVideo"
      v-model="qrVisible"
      width="1100px"
      :title="t('video_list.dialog_qr_title')"
    >
      <cp-qr-code
        :url="getViewLink(targetVideo.video_pool_id)"
        :data="{
          vid: targetVideo.video_pool_id
        }"
      ></cp-qr-code>
    </plv-dialog>

    <!-- 视频分辨率设置 -->
    <cp-resolution-setting
      v-model="resolutionVisible"
      :video="targetVideo"
    ></cp-resolution-setting>

    <!-- 网站代码调用 -->
    <cp-code-embed
      v-model="codeEmbedVisible"
      :video="targetVideo"
    ></cp-code-embed>

    <!-- 更改视频封面 -->
    <cp-change-cover
      v-model="changeCoverVisible"
      :video="targetVideo"
      @change="fetchVideoList"
    ></cp-change-cover>

    <!-- 视频预览弹窗 -->
    <video-preview-dialog
      v-model="previewVisible"
      :video="targetVideo"
      owner-preview
      @edit="handleEdit"
      @share="onActionClick('qrCode', $event)"
    ></video-preview-dialog>

    <!-- 标题重命名 -->
    <cp-rename-title
      v-model="titleRenameVisible"
      :video="targetVideo"
      @save="fetchVideoList"
    ></cp-rename-title>

    <!-- 观看权限设置 -->
    <cp-watch-permission
      v-model="watchPermissionVisible"
      :video="targetVideo"
      @save="fetchVideoList"
    ></cp-watch-permission>

    <!-- 防录屏设置 -->
    <cp-anti-record
      v-if="targetVideo"
      v-model="antiRecordVisible"
      :initial-ext="targetVideo.ext"
      @save="handleAntiRecordSave"
    ></cp-anti-record>

    <plv-dialog
      v-model="reviewHistoryVisible"
      width="620px"
      :title="t('video_audit_progress.title')"
    >
      <div class="video-audit-dialog">
        <p class="video-audit-dialog__video">
          {{ reviewHistoryVideo?.title }}
        </p>
        <div v-if="reviewHistoryLoading" class="video-audit-dialog__state">
          {{ t('video_audit_progress.loading') }}
        </div>
        <div
          v-else-if="!reviewHistory.length"
          class="video-audit-dialog__state"
        >
          {{ t('video_audit_progress.empty') }}
        </div>
        <div v-else class="video-audit-dialog__list">
          <article
            v-for="record in reviewHistory"
            :key="`${record.createdAt}-${record.statusAfter}-${record.action}`"
            :class="`video-audit-record video-audit-record--${record.action}`"
          >
            <span class="video-audit-record__dot"></span>
            <div>
              <strong>
                {{
                  record.action === 'approve'
                    ? t('video_audit_progress.approved')
                    : t('video_audit_progress.rejected')
                }}
              </strong>
              <p>
                {{ record.reason || t('video_audit_progress.no_reason') }}
              </p>
              <small>
                {{ record.reviewerName || t('video_audit_progress.platform') }}
                · {{ formatAuditTime(record.createdAt) }}
              </small>
            </div>
          </article>
        </div>
      </div>
    </plv-dialog>
  </div>
</template>

<script setup lang="ts">
import {
  Input as PlvInput,
  Checkbox as PlvCheckbox,
  Pagination as PlvPagination,
  Dropdown as PlvDropdown,
  DropdownMenu as PlvDropdownMenu,
  DropdownItem as PlvDropdownItem,
  Icon as PlvIcon,
  Table as PlvTable,
  TableColumn as PlvTableColumn,
  Dialog as PlvDialog,
  ConfigProvider as PlvConfigProvider,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { onMounted, computed, watch, ref } from 'vue';
import { GetVideoListItem } from '@/types/secure-video';
import { getViewLink, getVideoCover, getVideoId } from '@/tools/common';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { formatBytes, formatTime } from '@/tools/formatBytes';
import { useVideoList } from './use-video-list';
import { useVideoListAction } from './use-video-list-action';
import CpReplaceVideo from '@/pages/secure-video/replace-video/index.vue';
import CpResolutionSetting from '@/pages/secure-video/resolution-setting/index.vue';
import CpCodeEmbed from '@/pages/secure-video/code-embed/index.vue';
import CpQrCode from '@/pages/secure-video/qr-code/index.vue';
import CpChangeCover from '@/pages/secure-video/change-cover/index.vue';
import CpRenameTitle from '@/pages/secure-video/rename-title/index.vue';
import VideoPreviewDialog from '@/pages/secure-video/video-preview/indev.vue';
import CpWatchPermission from '@/pages/secure-video/watch-permission/index.vue';
import CpAntiRecord from '@/pages/secure-video/components/anti-record-settings-dialog.vue';
import {
  getVideoReviewHistoryApi,
  saveVideoBasicSettingsApi
} from '@/apis/secure-video';
import { mergeAntiRecordExt } from '@/pages/secure-video/utils/anti-record-preview';
import { canShareVideo } from '../utils/video-preview-access';
import sourcePlayButton from '@/pages/secure-category/source-play-button.vue';

const { t } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();

// 定义props
const props = defineProps({
  listTitle: {
    type: String,
    default: ''
  },
  /** 为 true 时不渲染内置标题行与顶栏绝对定位按钮区，由页面级 PageSectionHeader 统一间距与分割线 */
  hidePageTitleRow: {
    type: Boolean,
    default: false
  },
  needActionColumn: {
    type: Boolean,
    default: true
  },
  cataid: {
    type: String,
    default: undefined
  },
  // 可以传入额外的参数来调整接口请求
  requestParams: {
    type: Object,
    default: () => ({})
  },
  showSelectAll: {
    type: Boolean,
    default: true
  }
});

const displayListTitle = computed(() =>
  props.listTitle ? props.listTitle : t('video_list.list_title')
);

function videoStatusLabel(status: string | number | undefined) {
  if (status === undefined || status === null || status === '') {
    return t('video_list.processing');
  }
  const key = `video_status.m_${String(status)}`;
  const text = t(key);
  return text === key ? t('video_list.processing') : text;
}
const emit = defineEmits(['total-change']);

// 使用视频列表hook
const {
  state,
  handleSelectAll,
  toggleVideoSelection,
  handleSearch,
  handlePageChange,
  handleSizeChange,
  fetchVideoList,
  getVideoChecked
} = useVideoList(props);

watch(
  () => state.total,
  (n) => emit('total-change', n),
  { immediate: true }
);

// 视频列表操作
const {
  targetVideo,
  replaceVisible,
  replaceVideo,
  qrVisible,
  handleBeautifyQR,
  resolutionVisible,
  handlerResolution,
  codeEmbedVisible,
  handleCodeEmbed,
  changeCoverVisible,
  handleChangeCover,
  previewVisible,
  handlePreview,
  titleRenameVisible,
  handleRenameTitle,
  handleEdit,
  watchPermissionVisible,
  handleWatchPermission,
  handleCopyM3u8
} = useVideoListAction();

// 防录屏设置（单视频编辑）
const antiRecordVisible = ref(false);
const reviewHistoryVisible = ref(false);
const reviewHistoryLoading = ref(false);
const reviewHistoryVideo = ref<GetVideoListItem | null>(null);
const reviewHistory = ref<
  Array<{
    action: 'approve' | 'reject';
    statusBefore: number | null;
    statusAfter: number;
    reason: string | null;
    reviewerName: string | null;
    createdAt: string | number | null;
  }>
>([]);
const handleAntiRecord = (video: GetVideoListItem) => {
  targetVideo.value = video;
  antiRecordVisible.value = true;
};

async function handleAntiRecordSave(ext: Record<string, any>) {
  if (!targetVideo.value) return;
  await saveVideoBasicSettingsApi({
    videoPoolId: targetVideo.value.video_pool_id,
    ext
  });
  const merged = mergeAntiRecordExt(targetVideo.value.ext, ext);
  targetVideo.value.ext = merged as GetVideoListItem['ext'];
  const row = state.videoList.find(
    (item) => item.video_pool_id === targetVideo.value?.video_pool_id
  );
  if (row && row !== targetVideo.value) {
    row.ext = merged as GetVideoListItem['ext'];
  }
  antiRecordVisible.value = false;
  Toast.success(t('video_more_modal.anti_record_save_ok'));
  await fetchVideoList();
}

function formatAuditTime(value: string | number | null): string {
  if (!value) return '--';
  const timestamp =
    typeof value === 'number' ? value : new Date(value).getTime();
  return Number.isFinite(timestamp) ? formatTime(timestamp) : '--';
}

async function openReviewHistory(video: GetVideoListItem) {
  reviewHistoryVideo.value = video;
  reviewHistory.value = [];
  reviewHistoryVisible.value = true;
  reviewHistoryLoading.value = true;
  try {
    const result = await getVideoReviewHistoryApi(video.video_pool_id);
    reviewHistory.value = result.history || [];
  } catch {
    Toast.error(t('video_audit_progress.load_failed'));
  } finally {
    reviewHistoryLoading.value = false;
  }
}

// 处理操作按钮点击事件
const onActionClick = (type: string, video: GetVideoListItem) => {
  if (
    ['qrCode', 'embed', 'copyM3u8', 'viewPage'].includes(type) &&
    !canShareVideo(video.status)
  ) {
    Toast.warning(t('video_preview_dialog.share_after_publish'));
    return;
  }
  switch (type) {
    case 'edit':
      handleEdit(video);
      break;
    case 'preview':
      handlePreview(video);
      break;
    case 'qrCode':
      handleBeautifyQR(video);
      break;
    case 'replace':
      replaceVideo(video);
      break;
    case 'rename':
      handleRenameTitle(video);
      break;
    case 'changeCover':
      handleChangeCover(video);
      break;
    case 'embed':
      handleCodeEmbed(video);
      break;
    case 'copyM3u8':
      void handleCopyM3u8(video);
      break;
    case 'settings':
      handlerResolution(video);
      break;
    case 'permission':
      handleWatchPermission(video);
      break;
    case 'antiRecord':
      handleAntiRecord(video);
      break;
    case 'viewPage': {
      const url = getViewLink(video.video_pool_id);
      window.open(url, '_blank');
      break;
    }
  }
};

// 暴露获取选中视频的方法
defineExpose({
  getSelectedVideos: () => {
    return {
      selectAllChecked: state.selectAllChecked,
      selectedVideos: Array.from(state.selectedVideos),
      videoList: state.videoList
    };
  },
  getKeyword: () => state.searchKeyword,
  refreshList: fetchVideoList
});

// 初始化
onMounted(async () => {
  await fetchVideoList();
});
</script>

<style lang="scss" scoped>
.video-list-container {
  width: 100%;
  height: 100%;
  background: #FFFFFF;
  display: flex;
  flex-direction: column;
  padding: 0 9px 4px 22px;
  overflow: auto;

  &.video-list-container--embedded {
    /* 与顶栏主区竖分割线间距一致（22px） */
    padding: 0 0 0 22px;
    min-height: 0;
    flex: 1;
  }

  .pagination-wrapper {
    width: 100%;
    display: flex;
    align-items: center;
    margin-top: 20px;
  }

  .action-bar {
    display: flex;
    align-items: center;
    position: absolute;
    right: 30px;
    top: 24px;
    gap: 12px;
  }

  .list-header {
    padding: 16px 0;
    border-bottom: 1px solid #E2E8F0;
    display: flex;
    align-items: center;

    h3 {
      margin: 0;
      font-size: 18px;
      font-weight: 600;
      color: #475569;
    }

    .category-video-count {
      margin-left: 20px;
    }
  }

  :deep(.plv-table__bottom) {
    padding: 0;
  }

  .video-table {
    height: 100%;
    overflow: auto;
    display: flex;
    flex-direction: column;

    // 列宽定义
    .col-checkbox {
      width: 40px;
      flex-shrink: 0;
    }

    .col-item {
      font-size: 13px;
      color: #475569;
    }

    .col-status {
      font-size: 14px;
      color: #475569;
    }

    .video-review-state {
      display: grid;
      justify-items: start;
      gap: 4px;
    }

    .video-review-state__link {
      padding: 0;
      border: 0;
      background: transparent;
      color: #0f766e;
      font-family: inherit;
      font-size: 10px;
      cursor: pointer;
    }

    &.selected {
      background: #F1F5F9;
    }

    .video-thumbnail {
      width: 79px;
      height: 55px;
      background: #E2E8F0;
      overflow: hidden;
      border-radius: 2px;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }

    .video-info {
      .title {
        font-size: 12px;
        margin-bottom: 4px;
      }

      .meta {
        font-size: 12px;
        color: #64748B;
        line-height: 14px;

        .duration {
          margin-right: 8px;
        }

        .vid {
          font-size: 12px;
          display: block;
        }
      }
    }

    .status {
      font-size: 12px;
      color: #475569;

      &.pending {
        color: #C2410C;
      }

      &.published {
        color: #0F766E;
      }

      &.failed {
        color: #DC2626;
      }
    }

    .col-actions {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      gap: 12px;

      :deep(.cuplayer-button),
      :deep(.col-actions__btn) {
        padding: 0;
        height: auto;
        font-size: 13px;
        color: #0F766E;
        border: none;
        width: auto;
        min-width: auto;
        white-space: nowrap;
        flex-shrink: 0;

        &:hover {
          color: #0F766E;
        }
      }

      .more-btn {
        display: flex;
        align-items: center;
        gap: 4px;
        border: none;
        width: 28px !important;
        font-size: 12px;
        color: #0F766E;
      }
    }
  }

  .bottom-controls {
    display: flex;
    flex-direction: row;
    align-items: center;
    flex-shrink: 0;
    min-height: 70px;
    padding: 12px 0 14px;
    box-sizing: border-box;
    background: #FFFFFF;
    border-top: 1px solid #E2E8F0;
    gap: 0;

    .search-wrapper {
      width: 220px;
      display: flex;
      align-items: center;
      gap: 4px;
      margin-left: 16px;

      :deep(.plv-input__main) {
        height: 34px;
      }

      :deep(.cuplayer-button--default) {
        min-width: 36px;
      }

      .search-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 38px;
        height: 32px;
        padding: 0;
        min-width: 36px;
        min-height: 32px;
        box-sizing: border-box;

        :deep(.plv-icon) {
          font-size: 24px !important;
          margin: 0;
        }
      }
    }

    .pagination-wrapper {
      width: fit-content;
    }
  }

  .bottom-action-bar {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 0;
    width: 100%;
  }

  .bottom-controls-spacer {
    flex: 1;
  }

  .mobile-select-all {
    display: none;
  }
}

@media (max-width: 900px) {
  .video-list-container.video-list-container--embedded {
    height: auto;
    padding: 0;
    overflow: visible;

    .video-table {
      height: auto;
      overflow: visible;

      :deep(.plv-table__body__wrap) {
        overflow: visible;
      }

      :deep(.plv-table-header),
      :deep(.plv-table-body) {
        display: block;
        width: 100% !important;
        overflow: visible;
      }

      :deep(colgroup),
      :deep(.plv-table-header th:not(:first-child)) {
        display: none;
      }

      :deep(.plv-table-body tbody) {
        display: block;
      }

      :deep(.plv-table-body tr[row-type]) {
        display: grid;
        grid-template-columns: 24px 56px minmax(0, 1fr);
        align-items: center;
        gap: 8px 10px;
        padding: 12px 8px;
        border-bottom: 1px solid #E2E8F0;
      }

      :deep(.plv-table-body__td) {
        display: block;
        min-width: 0;
        padding: 0;
        text-align: left !important;
      }

      :deep(.plv-table-body__td:last-child:nth-child(8)) {
        grid-column: 1 / -1;
      }

      :deep(.plv-table-body__td:nth-child(4)),
      :deep(.plv-table-body__td:nth-child(6)) {
        grid-column: span 2;
      }

      .col-checkbox {
        width: auto;
      }

      .mobile-select-all {
        display: inline;
        white-space: nowrap;
      }

      .video-review-state__link {
        min-height: 28px;
        font-size: 12px;
        text-align: left;
      }

      .video-thumbnail {
        width: 56px;
        height: 40px;
      }

      .video-info {
        overflow-wrap: anywhere;

        .title {
          font-size: 14px;
        }
      }

      .col-actions {
        flex-wrap: wrap;
        gap: 4px 12px;

        :deep(.cuplayer-button) {
          min-height: 40px;
          white-space: normal;
          text-align: left;
        }

        .more-btn {
          width: auto !important;
        }
      }
    }

    .video-table--hide-header :deep(.plv-table__header__wrap) {
      display: none;
    }

    .bottom-controls {
      min-height: 0;

      .search-wrapper {
        width: 100%;
        margin-left: 0;

        .search-input {
          flex: 1;
          min-width: 0;
        }
      }

      .pagination-wrapper {
        width: 100%;

        :deep(.plv-pagination) {
          flex-wrap: wrap;
          justify-content: flex-start;
          row-gap: 8px;
        }
      }
    }

    .bottom-action-bar {
      flex-wrap: wrap;
      gap: 8px;

      .action-btn {
        min-height: 40px;
        max-width: 100%;
        white-space: normal;
      }
    }

    .bottom-controls-spacer {
      display: none;
    }
  }
}

// 下拉菜单样式
:deep(.plv-dropdown__popper) {
  background: #FFFFFF;
  border: 1px dashed #E2E8F0;
  box-shadow: 0 4px 10px 0 rgb(23 37 84 / 30%);
  border-radius: 5px;
  padding: 12px 0;

  .plv-dropdown-menu__item {
    padding: 8px 24px;
    font-size: 12px;
    color: #64748B;
    line-height: 30px;

    &:hover {
      background: #F8FAFC;
      color: #475569;
    }
  }
}

:deep(.plv-table-body__tr--hover) {
  button {
    background-color: #F8FAFC;
  }
}
.video-audit-dialog {
  padding: 2px 2px 6px;
}

.video-audit-dialog__video {
  margin: 0 0 14px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f8fafc;
  color: #475569;
  font-size: 12px;
  font-weight: 620;
}

.video-audit-dialog__state {
  display: grid;
  min-height: 150px;
  place-items: center;
  color: #94a3b8;
  font-size: 11px;
}

.video-audit-dialog__list {
  display: grid;
  gap: 9px;
}

.video-audit-record {
  display: grid;
  grid-template-columns: 9px minmax(0, 1fr);
  gap: 10px;
  padding: 12px;
  border: 1px solid #e7f5f3;
  border-radius: 11px;
  background: #fbfdfc;
}

.video-audit-record__dot {
  width: 7px;
  height: 7px;
  margin-top: 4px;
  border-radius: 50%;
  background: #0f766e;
}

.video-audit-record--reject .video-audit-record__dot {
  background: #dc2626;
}

.video-audit-record strong {
  color: #334155;
  font-size: 11px;
}

.video-audit-record p {
  margin: 5px 0;
  color: #64748b;
  font-size: 10px;
  line-height: 1.6;
}

.video-audit-record small {
  color: #94a3b8;
  font-size: 9px;
}
</style>
