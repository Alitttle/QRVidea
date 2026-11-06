import { deleteVideosPermanentApi, restoreVideoApi } from '@/apis/secure-video';
import { plvConfirm } from '@/tools/components';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import { ref } from 'vue';
import { useI18n } from '@/intl/i18n';

export const useVideoRecycleBin = () => {
  const { t } = useI18n();
  const videoListRef = ref();

  // 恢复视频
  const handleRestoreVideo = async () => {
    const refData = videoListRef.value?.getSelectedVideos();
    const { selectAllChecked, selectedVideos } = refData;
    if (!selectAllChecked && selectedVideos.length === 0) {
      Toast.warning(t('video_list.recycle_select_to_restore'));
      return;
    }
    await plvConfirm({
      message: t('video_list.recycle_confirm_restore')
    });
    await restoreVideoApi({
      isRecoverAll: selectAllChecked,
      videoPoolIdList: selectedVideos
    });
    Toast.success(t('video_list.recycle_restore_ok'));
    videoListRef.value?.refreshList();
  };

  // 删除视频
  const handleDeleteVideo = async () => {
    const refData = videoListRef.value?.getSelectedVideos();
    const { selectAllChecked, selectedVideos } = refData;
    if (!selectAllChecked && selectedVideos.length === 0) {
      Toast.warning(t('video_list.recycle_select_to_wipe'));
      return;
    }
    await plvConfirm({
      message: t('video_list.recycle_confirm_wipe')
    });
    await deleteVideosPermanentApi({
      isDeleteAll: selectAllChecked,
      videoPoolIdList: selectedVideos,
      keyword: videoListRef.value?.getKeyword() || ''
    });
    Toast.success(t('video_list.recycle_wipe_ok'));
    videoListRef.value?.refreshList();
  };

  return {
    videoListRef,
    handleRestoreVideo,
    handleDeleteVideo
  };
};
