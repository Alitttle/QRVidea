import { GetVideoListItem } from '@/types/secure-video';
import { ref } from 'vue';
import router from '@/router';
import { copyVideoUrl } from '@/tools/common';
import { getVideoM3u8Link } from '@/tools/video-m3u8-link';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import { useI18n } from '@/intl/i18n';

export function useVideoListAction() {
  const { t } = useI18n();
  const targetVideo = ref();

  // 替换视频
  const replaceVisible = ref(false);
  const replaceVideo = (video: GetVideoListItem) => {
    targetVideo.value = video;
    replaceVisible.value = true;
  };

  // 生成二维码, TODO: 传入数据
  const qrVisible = ref(false);
  const handleBeautifyQR = (video: GetVideoListItem) => {
    targetVideo.value = video;
    qrVisible.value = true;
  };

  // 分辨率设置
  const resolutionVisible = ref(false);
  const handlerResolution = (video: GetVideoListItem) => {
    targetVideo.value = video;
    resolutionVisible.value = true;
  };

  // 网站代码调用
  const codeEmbedVisible = ref(false);
  const handleCodeEmbed = (video: GetVideoListItem) => {
    targetVideo.value = video;
    codeEmbedVisible.value = true;
  };

  // 更改视频封面
  const changeCoverVisible = ref(false);
  const handleChangeCover = (video: GetVideoListItem) => {
    targetVideo.value = video;
    changeCoverVisible.value = true;
  };

  // 视频预览
  const previewVisible = ref(false);
  const handlePreview = (video: GetVideoListItem) => {
    targetVideo.value = video;
    previewVisible.value = true;
  };

  // 标题重命名
  const titleRenameVisible = ref(false);
  const handleRenameTitle = (video: GetVideoListItem) => {
    targetVideo.value = video;
    titleRenameVisible.value = true;
  };

  // 编辑
  function handleEdit(video: GetVideoListItem) {
    router.push(`/secure/video/edit/${video.video_pool_id}`);
  }

  // 观看权限
  const watchPermissionVisible = ref(false);
  const handleWatchPermission = (video: GetVideoListItem) => {
    targetVideo.value = video;
    watchPermissionVisible.value = true;
  };

  // 复制 m3u8
  const handleCopyM3u8 = async (video: GetVideoListItem) => {
    const link = getVideoM3u8Link(video);
    if (!link) {
      Toast.warning(t('video_list.toast_m3u8_empty'));
      return;
    }
    await copyVideoUrl(link, t('video_list.toast_m3u8_copied'));
  };

  return {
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
  };
}
