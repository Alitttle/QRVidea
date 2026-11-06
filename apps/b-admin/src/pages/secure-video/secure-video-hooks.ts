import { deleteVideoApi } from '@/apis/secure-video';
import {
  addSecureVideoCataApi,
  moveVideosToCataApi
} from '@/apis/secure-category';
import type { VideoCategoryTree } from '@/types/secure-video';
import { reactive, ref } from 'vue';
import { formatBytes, formatTime } from '@/tools/formatBytes';
import router from '@/router';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import { plvConfirm } from '@/tools/components';
import { categoryListStore } from '../secure-category/use-category-list';
import { useI18n } from '@/intl/i18n';

const { refreshList, initList } = categoryListStore;

// 新增 useVideoCategoryList hook
export function useVideoCategoryList() {
  const { t } = useI18n();
  // 所有状态用 reactive 管理
  const state = reactive({
    selectedCategory: '',
    selectedNode: {} as VideoCategoryTree,
    showMoveDialog: false
  });

  const addCategoryForm = ref({
    visible: false,
    name: ''
  });

  // 视频列表实例
  const videoListRef = ref();

  // 节点点击
  function handleNodeClick(data: VideoCategoryTree) {
    state.selectedCategory = String(data.id);
    state.selectedNode = data;
  }

  // 切换移动视频分类弹窗
  async function switchMoveDialog() {
    const refData = videoListRef.value?.getSelectedVideos();
    if (!refData.selectAllChecked && refData.selectedVideos.length === 0) {
      Toast.warning(t('video_page.select_videos_to_move'));
      return;
    }
    state.showMoveDialog = true;
  }

  // 移动视频分类
  async function moveVideoCategory(data: VideoCategoryTree) {
    const refData = videoListRef.value?.getSelectedVideos();
    const { selectAllChecked, selectedVideos } = refData;
    await moveVideosToCataApi({
      targetCataid: String(data.id),
      currentCataid: state.selectedCategory,
      isAll: selectAllChecked,
      vids: selectedVideos,
      containSubCata: false
    });
    await refreshList();
    await videoListRef.value?.refreshList();
    Toast.success(t('video_page.move_success'));
    state.showMoveDialog = false;
  }

  // 上传
  function handleUploadVideo() {
    router.push('/secure/upload');
  }

  function manageCategory() {
    router.push(`/secure/category`);
  }

  // 删除
  async function handleBatchDelete() {
    const refData = videoListRef.value?.getSelectedVideos();
    const { selectAllChecked, selectedVideos } = refData;
    if (!selectAllChecked && selectedVideos.length === 0) {
      Toast.warning(t('video_page.select_videos_to_delete'));
      return;
    }
    await plvConfirm({
      message: t('video_page.confirm_delete_videos')
    });
    await deleteVideoApi({
      isDeleteAll: selectAllChecked,
      videoPoolIdList: selectedVideos,
      cataid: state.selectedCategory
    });
    Toast.success(t('video_page.delete_success'));
    await videoListRef.value?.refreshList();
  }

  // 新增分类
  async function handleAddOrModifyCategory(categoryName?: string) {
    const newCategoryName = categoryName || addCategoryForm.value.name;
    if (!newCategoryName) {
      Toast.warning(t('video_page.enter_folder_name'));
      return;
    }
    const res = await addSecureVideoCataApi({
      cataname: newCategoryName,
      parentid: 1
    });
    if (res?.cataid) {
      await refreshList();
    }
    Toast.success(t('video_page.folder_created', { name: newCategoryName }));
    addCategoryForm.value = {
      visible: false,
      name: ''
    };
  }

  // 初始化
  async function init() {
    await initList();
  }

  return {
    state,
    addCategoryForm,
    videoListRef,
    handleNodeClick,
    switchMoveDialog,
    moveVideoCategory,
    handleUploadVideo,
    handleBatchDelete,
    handleAddOrModifyCategory,
    formatBytes,
    formatTime,
    init,
    manageCategory
  };
}
