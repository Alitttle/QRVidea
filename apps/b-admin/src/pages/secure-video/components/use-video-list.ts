import { getVideoListApi } from '@/apis/secure-video';
import type { GetVideoListDto, GetVideoListItem } from '@/types/secure-video';
import { onMounted, onUnmounted, reactive, watch } from 'vue';

const VIDEO_STATUS_REFRESH_MS = 2000;
// The queue and encoding statuses returned by the video list API.
const PROCESSING_STATUSES = new Set([5, 6, 10, 20, 21, 22, 23, 24, 25, 26, 70, 72, 75]);

// 新增 useVideoCategoryList hook
export function useVideoList(props: {
  cataid?: string;
  // 可以传入额外的参数来调整接口请求
  requestParams: Record<string, any>;
}) {
  // 所有状态用 reactive 管理
  const state = reactive({
    searchKeyword: '',
    currentPage: 1,
    pageSize: 25,
    videoList: [] as GetVideoListItem[],
    total: 0,
    selectAll: false,
    selectAllChecked: false,
    selectedVideos: new Set<string>(),
    // 添加一个版本号，用于在Set变化时强制触发更新
    selectionVersion: 0
  });

  let activeQuery: GetVideoListDto | undefined;
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;
  let requestVersion = 0;
  let fetching = false;

  function scheduleStatusRefresh(delay = VIDEO_STATUS_REFRESH_MS) {
    clearTimeout(refreshTimer);
    const query = activeQuery;
    if (
      !query ||
      fetching ||
      document.hidden ||
      !state.videoList.some((video) => PROCESSING_STATUSES.has(Number(video.status)))
    ) {
      return;
    }
    refreshTimer = setTimeout(() => {
      // Keep the last list visible after a transient error and retry on the next tick.
      void loadVideoList(query, true).catch(() => undefined);
    }, delay);
  }

  async function loadVideoList(query: GetVideoListDto, background: boolean) {
    const version = ++requestVersion;
    fetching = true;
    clearTimeout(refreshTimer);
    try {
      const result = await getVideoListApi(query, { suppressErrorToast: background });
      if (version === requestVersion) {
        state.videoList = result.list || [];
        state.total = result.total || 0;
      }
    } finally {
      // A late poll must not replace a newer category, search or page.
      if (version === requestVersion) {
        fetching = false;
        scheduleStatusRefresh();
      }
    }
  }

  function fetchVideoList() {
    activeQuery = {
      page: state.currentPage,
      size: state.pageSize,
      keyword: state.searchKeyword,
      cataid: props.cataid,
      ...props.requestParams
    };
    return loadVideoList(activeQuery, false);
  }

  function refreshWhenVisible() {
    scheduleStatusRefresh(0);
  }

  onMounted(() => document.addEventListener('visibilitychange', refreshWhenVisible));
  onUnmounted(() => {
    ++requestVersion;
    clearTimeout(refreshTimer);
    document.removeEventListener('visibilitychange', refreshWhenVisible);
  });

  // 全选/取消全选
  function handleSelectAll(checked: boolean) {
    if (checked) {
      state.selectAll = true;
      state.selectAllChecked = true;
      state.selectedVideos = new Set();
    } else {
      state.selectAll = false;
      state.selectAllChecked = false;
      state.selectedVideos = new Set();
    }
  }

  // 单选
  function toggleVideoSelection(videoId: string, checked: boolean) {
    if (state.selectAllChecked) {
      if (checked) {
        state.selectedVideos.delete(videoId);
      } else {
        state.selectedVideos.add(videoId);
      }
    } else {
      if (checked) {
        state.selectedVideos.add(videoId);
      } else {
        state.selectedVideos.delete(videoId);
      }
    }
    if (state.selectAllChecked) {
      if (state.selectedVideos.size > 0) {
        state.selectAll = false;
      } else {
        state.selectAll = true;
      }
    }
    // 增加版本号强制更新
    state.selectionVersion++;
  }

  function getVideoChecked(videoId: string) {
    // 使用selectionVersion确保函数依赖于响应式状态
    const selectionVersion = state.selectionVersion;
    if (state.selectAllChecked) {
      return !state.selectedVideos.has(videoId);
    } else {
      return state.selectedVideos.has(videoId);
    }
  }

  // 分页
  function handlePageChange(page: number) {
    state.currentPage = page;
    fetchVideoList();
  }
  function handleSizeChange(size: number) {
    state.currentPage = 1;
    state.pageSize = size;
    fetchVideoList();
  }

  // 搜索
  function handleSearch() {
    fetchVideoList();
  }

  watch(() => props.cataid, fetchVideoList);

  return {
    state,
    toggleVideoSelection,
    handleSelectAll,
    handleSearch,
    handlePageChange,
    handleSizeChange,
    fetchVideoList,
    getVideoChecked
  };
}
