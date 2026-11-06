<template>
  <plv-dialog
    v-model="visible"
    :title="dialogTitle"
    width="900px"
    @close="handleCancel"
  >
    <div class="video-select-dialog">
      <!-- 搜索和筛选区域 -->
      <div class="search-section">
        <div class="search-row">
          <plv-input
            v-model="searchForm.keyword"
            :placeholder="t('video_select_dialog.search_placeholder')"
            class="search-input"
            @keyup.enter="handleSearch"
          >
            <template #suffix>
              <plv-icon name="search" @click="handleSearch" />
            </template>
          </plv-input>
          <plv-select
            v-model="searchForm.cataid"
            :placeholder="t('video_select_dialog.category_placeholder')"
            class="filter-select"
            clearable
            @change="handleSearch"
          >
            <plv-select-option
              v-for="category in categoryList"
              :key="category.cataid"
              :label="category.cataname"
              :value="category.cataid"
            />
          </plv-select>
        </div>
      </div>

      <!-- 视频列表区域 -->
      <div class="video-list-section">
        <div v-if="loading" class="loading-container">
          <plv-loading />
          <span>{{ t('video_select_dialog.loading') }}</span>
        </div>

        <div v-else-if="videoList.length === 0" class="empty-container">
          <plv-icon name="video" size="48" />
          <p>{{ t('video_select_dialog.empty') }}</p>
        </div>

        <div v-else class="video-list">
          <div
            v-for="video in videoList"
            :key="video.video_pool_id"
            class="video-item"
            :class="{
              'is-selected': selectedVideos.includes(video.video_pool_id),
              'is-disabled': isVideoDisabled(video.video_pool_id)
            }"
            @click="
              !isVideoDisabled(video.video_pool_id) &&
              toggleVideoSelection(video.video_pool_id)
            "
          >
            <div class="video-checkbox" @click.stop>
              <plv-checkbox
                :checked="selectedVideos.includes(video.video_pool_id)"
                :disabled="isVideoDisabled(video.video_pool_id)"
                @change="
                  !isVideoDisabled(video.video_pool_id) &&
                  handleCheckboxChange(video.video_pool_id, $event)
                "
              />
            </div>
            <div class="video-thumbnail">
              <img
                :src="getVideoCover(video)"
                :alt="video.title"
                class="thumbnail-img"
                @error="handleImageError"
              />
              <div class="thumbnail-placeholder">
                <plv-icon name="video" size="24" />
              </div>
            </div>
            <div class="video-info">
              <div class="video-title">
                {{ video.title }}
                <span
                  v-if="isVideoDisabled(video.video_pool_id)"
                  class="added-tag"
                >
                  {{ t('video_select_dialog.tag_added') }}
                </span>
              </div>
              <div class="video-meta">
                <span class="video-id">{{ video.video_pool_id }}</span>
              </div>
            </div>
            <div class="video-stats">
              <div class="play-duration">
                {{ video.ext?.duration || '00:00:00' }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 分页区域：内层 ConfigProvider 保证弹层内分页文案与当前语言一致（polyv-ui 依赖 inject / locale 对象） -->
      <div v-if="!loading && videoList.length > 0" class="pagination-section">
        <plv-config-provider :locale="polyvPaginationLocale">
          <plv-pagination
            :current-page="pagination.page"
            :page-size="pagination.pageSize"
            :total="pagination.total"
            :page-sizes="[5, 10, 25, 50]"
            :layout="['prev', 'pager', 'next', 'total', 'sizes', 'jumper']"
            @currentChange="handlePageChange"
            @pageSizeChange="handlePageSizeChange"
          />
        </plv-config-provider>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <cuplayer-button @click="handleCancel">
          {{ t('video_select_dialog.btn_cancel') }}
        </cuplayer-button>
        <cuplayer-button
          :disabled="selectedVideosCount === 0"
          @click="handleConfirm"
        >
          {{ t('video_select_dialog.btn_confirm') }} ({{ selectedVideosCount }})
        </cuplayer-button>
      </div>
    </template>
  </plv-dialog>
</template>

<script lang="ts" setup>
import { ref, reactive, computed, watch, onMounted, nextTick } from 'vue';
import {
  ConfigProvider as PlvConfigProvider,
  Dialog as PlvDialog,
  Input as PlvInput,
  Select as PlvSelect,
  SelectOption as PlvSelectOption,
  Icon as PlvIcon,
  Loading as PlvLoading,
  Checkbox as PlvCheckbox,
  Pagination as PlvPagination,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { getAlbumListVideoApi } from '@/apis/album';
import { getSecureVideoCataListApi } from '@/apis/secure-category';
import type {
  AlbumVideoListParams,
  AlbumVideoItem,
  VideoCategory
} from '@/types/secure-video';
import { getVideoCover, flattenCategoryTree, getVideoId } from '@/tools/common';
import { isAlbumItemSelectableForColumnVod } from '@/tools/column-video-picker-filters';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

const { t } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();

interface Props {
  value: boolean;
  title?: string;
  mode?: 'single' | 'multiple';
  initialSelectedVideos?: string[];
  excludedVideoIds?: string[];
  /** 专栏添加视频：列表隐藏 PDF/文档等非点播视频条目（按扩展名与 ext 标记） */
  restrictToColumnVod?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  mode: 'multiple',
  initialSelectedVideos: () => [],
  excludedVideoIds: () => [],
  restrictToColumnVod: false
});

const dialogTitle = computed(() =>
  props.title ? props.title : t('video_select_dialog.title_default')
);

const emit = defineEmits<{
  (e: 'input', value: boolean): void;
  (e: 'update:value', value: boolean): void;
  (e: 'confirm', videoIds: string[]): void;
  (e: 'cancel'): void;
  (e: 'select', videoIds: string[]): void;
}>();

// 对话框显示状态
const visible = computed({
  get() {
    return props.value;
  },
  set(val) {
    emit('input', val);
    emit('update:value', val);
  }
});

// 搜索表单
const searchForm = reactive({
  keyword: '',
  cataid: '',
  status: ''
});

// 分页信息
const pagination = reactive({
  page: 1,
  pageSize: 5,
  total: 0
});

// 视频列表和加载状态
const videoList = ref<AlbumVideoItem[]>([]);
const loading = ref(false);
const selectedVideos = ref<string[]>([]);

// 分类列表
const categoryList = ref<VideoCategory[]>([]);

// 判断视频是否被禁用（已添加的视频）
const isVideoDisabled = (videoId: string): boolean => {
  return props.excludedVideoIds?.includes(videoId) || false;
};

// 计算选择视频的数量
const selectedVideosCount = computed(() => {
  return selectedVideos.value.length;
});

// 防抖定时器
let searchTimer: number | null = null;

// 是否正在重置表单，避免触发不必要的搜索
const isResetting = ref(false);

// 加载视频列表
const loadVideoList = async () => {
  loading.value = true;
  try {
    const params: AlbumVideoListParams = {
      page: pagination.page,
      pageSize: pagination.pageSize,
      keyword: searchForm.keyword || undefined,
      status: searchForm.status ? Number(searchForm.status) : undefined,
      cataid: searchForm.cataid ? Number(searchForm.cataid) : undefined
    };

    const response = await getAlbumListVideoApi(params);
    let rows =
      response?.contents.map((item) => {
        return {
          ...item,
          video_pool_id: getVideoId(item.video_pool_id)
        };
      }) || [];
    if (props.restrictToColumnVod) {
      rows = rows.filter(isAlbumItemSelectableForColumnVod);
    }
    videoList.value = rows;
    pagination.total = response?.totalPages || 0;
  } catch (error) {
    Toast.error(t('video_select_dialog.toast_load_fail'));
    // eslint-disable-next-line no-console
    console.error('加载视频列表失败:', error);
  } finally {
    loading.value = false;
  }
};

// 加载分类列表
const loadCategoryList = async () => {
  try {
    const response = await getSecureVideoCataListApi();
    const list =
      response && typeof response === 'object' && 'list' in response
        ? (response as { list?: unknown }).list
        : null;
    // 处理分类数据，确保正确显示所有分类选项
    if (Array.isArray(list)) {
      categoryList.value = (list as VideoCategory[]).flatMap((item) =>
        flattenCategoryTree(item)
      );
    } else if (response) {
      // 如果返回的是单个分类对象（包含children），需要扁平化处理
      if (response.children) {
        categoryList.value = flattenCategoryTree(response);
      } else if (Array.isArray(response)) {
        categoryList.value = response;
      } else if ('cataid' in response) {
        categoryList.value = [response];
      } else {
        categoryList.value = [];
      }
    } else {
      categoryList.value = [];
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('加载分类列表失败:', error);
  }
};

// 搜索处理
const handleSearch = () => {
  pagination.page = 1;
  loadVideoList();
};

// 防抖搜索
const debouncedSearch = () => {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
  searchTimer = setTimeout(() => {
    handleSearch();
  }, 500); // 500ms 防抖
};

// 分页处理
const handlePageChange = (page: number) => {
  pagination.page = page;
  loadVideoList();
};

const handlePageSizeChange = (pageSize: number) => {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  loadVideoList();
};

// 切换视频选择状态
const toggleVideoSelection = (videoId: string, checked?: boolean) => {
  // 如果是单选模式，清除其他选择
  if (props.mode === 'single') {
    if (
      checked === true ||
      (checked === undefined && !selectedVideos.value.includes(videoId))
    ) {
      selectedVideos.value = [videoId];
    } else {
      selectedVideos.value = [];
    }
    return;
  }

  // 多选模式逻辑
  if (checked !== undefined) {
    const index = selectedVideos.value.indexOf(videoId);
    if (checked && index === -1) {
      selectedVideos.value.push(videoId);
    } else if (!checked && index > -1) {
      selectedVideos.value.splice(index, 1);
    }
  } else {
    const index = selectedVideos.value.indexOf(videoId);
    if (index > -1) {
      selectedVideos.value.splice(index, 1);
    } else {
      selectedVideos.value.push(videoId);
    }
  }
};

// 处理复选框变化
const handleCheckboxChange = (videoId: string, checked: boolean) => {
  toggleVideoSelection(videoId, checked);
};

// 确认选择
const handleConfirm = () => {
  if (selectedVideos.value.length === 0) {
    Toast.warning(t('video_select_dialog.toast_pick'));
    return;
  }

  // 触发选择事件，让父组件处理业务逻辑
  emit('select', [...selectedVideos.value]);
  emit('confirm', [...selectedVideos.value]);
  emit('input', false);
  emit('update:value', false);
};

// 取消选择
const handleCancel = () => {
  selectedVideos.value = [];
  emit('cancel');
  emit('input', false);
  emit('update:value', false);
};

// 图片加载错误处理
const handleImageError = (event: Event) => {
  const img = event.target as HTMLImageElement;
  const thumbnail = img.parentElement;
  if (thumbnail) {
    // 隐藏图片，显示占位符
    img.style.display = 'none';
    const placeholder = thumbnail.querySelector(
      '.thumbnail-placeholder'
    ) as HTMLElement;
    if (placeholder) {
      placeholder.style.display = 'flex';
    }
  }
};

// 监听搜索关键词变化
watch(
  () => searchForm.keyword,
  () => {
    if (!isResetting.value) {
      debouncedSearch();
    }
  }
);

// 监听对话框显示状态
watch(visible, (newVal) => {
  if (newVal) {
    // 设置重置标志，避免触发搜索
    isResetting.value = true;

    // 设置已选中的视频（从props传入）
    selectedVideos.value = [...(props.initialSelectedVideos || [])];
    searchForm.keyword = '';
    searchForm.cataid = '';
    searchForm.status = '';
    pagination.page = 1;

    // 重置标志
    nextTick(() => {
      isResetting.value = false;
    });

    // 加载数据
    loadVideoList();
    if (categoryList.value.length === 0) {
      loadCategoryList();
    }
  }
});

onMounted(() => {
  loadCategoryList();
});
</script>

<style lang="scss" scoped>
.video-select-dialog {
  height: 500px;
  display: flex;
  flex-direction: column;

  .search-section {
    margin-bottom: 16px;

    .search-row {
      display: flex;
      gap: 12px;
      align-items: center;

      .search-input {
        flex: 1;
      }

      .filter-select {
        width: 140px;
      }
    }
  }

  .video-list-section {
    flex: 1;
    overflow-y: auto;
    margin-bottom: 16px;

    .loading-container,
    .empty-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 200px;
      color: var(--plv-color-text-secondary);

      .plv-icon {
        margin-bottom: 12px;
      }
    }

    .video-list {
      display: flex;
      flex-direction: column;
      gap: 8px;

      .video-item {
        display: flex;
        align-items: center;
        padding: 12px;
        border: 1px solid var(--plv-color-border);
        border-radius: 4px;
        cursor: pointer;
        transition: all 0.2s ease;

        &:hover {
          border-color: var(--plv-color-primary);
          background-color: var(--plv-color-fill-light);
        }

        &.is-selected {
          border-color: var(--plv-color-primary);
          background-color: var(--plv-color-primary-light-9);
        }

        &.is-disabled {
          opacity: 0.6;
          cursor: not-allowed;

          &:hover {
            border-color: var(--plv-color-border);
            background-color: transparent;
          }
        }

        .video-checkbox {
          margin-right: 12px;
          flex-shrink: 0;
        }

        .video-thumbnail {
          position: relative;
          width: 80px;
          height: 45px;
          margin-right: 12px;
          flex-shrink: 0;
          border-radius: 2px;
          overflow: hidden;
          background-color: var(--plv-color-fill-light);

          .thumbnail-img {
            width: 100%;
            height: 100%;
            object-fit: cover;
          }

          .thumbnail-placeholder {
            display: none;
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            align-items: center;
            justify-content: center;
            color: var(--plv-color-text-tertiary);
            background-color: var(--plv-color-fill-light);
          }
        }

        .video-info {
          flex: 1;
          min-width: 0;

          .video-title {
            font-size: 14px;
            font-weight: 500;
            color: var(--plv-color-text-primary);
            margin-bottom: 4px;
            display: flex;
            align-items: center;

            .added-tag {
              margin-left: 8px;
              padding: 2px 6px;
              font-size: 12px;
              color: var(--plv-color-success);
              background-color: var(--plv-color-success-light-9);
              border-radius: 2px;
            }
          }

          .video-meta {
            display: flex;
            align-items: center;
            gap: 12px;
            font-size: 12px;
            color: var(--plv-color-text-secondary);

            .video-id {
              font-family: monospace;
            }
          }
        }

        .video-stats {
          flex-shrink: 0;
          margin-left: 12px;

          .play-duration {
            font-size: 12px;
            color: var(--plv-color-text-secondary);
          }
        }
      }
    }
  }

  .pagination-section {
    display: flex;
    justify-content: center;
  }
}

.dialog-footer {
  width: 100% !important;
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
</style>
