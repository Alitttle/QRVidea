import { getVideoListApi } from '@/apis/secure-video';
import type { GetVideoListItem } from '@/types/secure-video';
import { reactive, watch } from 'vue';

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

  // 获取视频列表
  async function fetchVideoList() {
    const params = {
      page: state.currentPage,
      size: state.pageSize,
      keyword: state.searchKeyword,
      cataid: props.cataid,
      ...props.requestParams
    };
    const result = await getVideoListApi(params);
    state.videoList = result.list || [];
    state.total = result.total || 0;
  }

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
