<template>
  <div class="album-setting-container">
    <cuplayer-button
      type="operate"
      class="album-setting-back"
      @click="handleBack"
    >
      {{ t('album_content_setting.back') }}
    </cuplayer-button>
    <plv-tabs v-model="activeTab">
      <plv-tab-pane
        :label="t('album_content_setting.tab_content')"
        name="content"
      >
        <div class="album-setting-content">
          <plv-alert
            :title="t('album_content_setting.alert_title')"
            type="info"
            :closable="false"
            show-icon
          />
          <div class="actions">
            <cuplayer-button
              type="new"
              width="144px"
              @click="openCreateGroupDialog"
            >
              {{ t('album_content_setting.btn_create_group') }}
            </cuplayer-button>
          </div>
          <div class="content-setting">
            <!-- TODO: Add drag and drop functionality -->
            <div class="groups-tip">
              {{ t('album_content_setting.groups_tip_1') }}
              <br />
              {{ t('album_content_setting.groups_tip_2') }}
              <br />
              {{ t('album_content_setting.groups_tip_3') }}
            </div>
            <div class="groups-container">
              <div v-if="loadingGroups" class="loading-container">
                <plv-loading />
                <span>{{ t('album_content_setting.loading_groups') }}</span>
              </div>
              <div
                v-for="(group, groupIndex) in contentData.groups"
                :key="group.id || groupIndex"
                class="group-item"
              >
                <div class="group-header" @click="handleGroupClick(group)">
                  <div class="group-header-left">
                    <plv-icon
                      icon="caret-down"
                      class="collapse-icon"
                      :class="{ 'is-collapsed': group.isCollapsed }"
                    />
                    <span class="group-title">{{ group.title }}</span>
                  </div>
                  <div class="group-actions" @click.stop>
                    <cuplayer-button
                      type="operate"
                      @click="openVideoSelectDialog(group.id)"
                    >
                      {{ t('album_content_setting.btn_add_video') }}
                    </cuplayer-button>
                    <cuplayer-button
                      type="delete"
                      @click="handleDeleteGroup(group.id, group.title)"
                    >
                      {{ t('album_content_setting.btn_delete_group') }}
                    </cuplayer-button>
                  </div>
                </div>
                <div v-show="!group.isCollapsed" class="video-list">
                  <!-- 加载状态 -->
                  <div
                    v-if="loadingGroupVideos[group.id] === true"
                    class="loading-videos"
                  >
                    <plv-loading />
                    <span>{{ t('album_content_setting.loading_videos') }}</span>
                  </div>
                  <!-- 视频列表 -->
                  <div v-else class="video-list-container">
                    <div
                      v-for="(video, videoIndex) in group.videos"
                      :key="videoIndex"
                      class="video-item"
                      draggable="true"
                      :data-group-id="group.id"
                      :data-video-id="video.id"
                      :data-video-index="videoIndex"
                      @dragstart="handleDragStart"
                      @dragover="handleDragOver"
                      @drop="handleDrop"
                      @dragend="handleDragEnd"
                    >
                      <div class="video-info">
                        <div class="drag-handle">
                          <plv-icon icon="drag" class="drag-icon" />
                        </div>
                        <img
                          :src="video.thumbnail"
                          alt="thumbnail"
                          class="thumbnail"
                        />
                        <div class="video-details">
                          <p class="video-title">{{ video.title }}</p>
                          <p class="video-meta">
                            {{ video.duration }} | ID: {{ video.id }}
                          </p>
                        </div>
                      </div>
                      <cuplayer-button
                        type="delete"
                        @click="
                          handleRemoveVideo(group.id, video.id, video.title)
                        "
                      >
                        {{ t('album_content_setting.btn_remove') }}
                      </cuplayer-button>
                    </div>
                    <div v-if="group.videos.length === 0" class="empty-videos">
                      <p>{{ t('album_content_setting.empty_videos') }}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </plv-tab-pane>
      <plv-tab-pane
        :label="t('album_content_setting.tab_appearance')"
        name="appearance"
      >
        <div class="appearance-setting">
          <plv-form label-position="right" label-width="100px">
            <plv-form-item
              :label="t('album_content_setting.label_album_title')"
            >
              <plv-input v-model="appearanceForm.title" />
            </plv-form-item>
            <plv-form-item :label="t('album_content_setting.label_cover_type')">
              <plv-radio-group v-model="appearanceForm.coverType">
                <div class="group-radio">
                  <plv-radio label="image" value="image">
                    {{ t('album_content_setting.cover_type_image') }}
                  </plv-radio>
                  <plv-radio label="video" value="video">
                    {{ t('album_content_setting.cover_type_video') }}
                  </plv-radio>
                </div>
              </plv-radio-group>
            </plv-form-item>
            <plv-form-item v-if="appearanceForm.coverType === 'video'">
              <cuplayer-button
                width="96px"
                type="normal"
                @click="showSettingVideoSelectDialog = true"
              >
                {{ t('album_content_setting.btn_select_video') }}
              </cuplayer-button>
            </plv-form-item>
            <plv-form-item
              :label="t('album_content_setting.label_cover_preview')"
            >
              <image-selector
                v-if="appearanceForm.coverType === 'image'"
                v-model="appearanceForm.coverContent"
                class="image-upload"
                style="width: 90px; height: 90px"
              />
              <video-preview-player
                v-if="appearanceForm.coverType === 'video'"
                class="video-preview-player"
                :video-id="appearanceForm.coverContent"
              ></video-preview-player>
            </plv-form-item>
            <plv-form-item
              :label="t('album_content_setting.label_title_status')"
            >
              <div class="group-radio">
                <plv-radio-group v-model="appearanceForm.titleShowFlag">
                  <plv-radio label="show" value="Y">
                    {{ t('album_content_setting.title_status_show') }}
                  </plv-radio>
                  <plv-radio label="hide" value="N">
                    {{ t('album_content_setting.title_status_hide') }}
                  </plv-radio>
                </plv-radio-group>
              </div>
            </plv-form-item>
            <plv-form-item :label="t('album_content_setting.label_album_desc')">
              <plv-textarea
                v-model="appearanceForm.describ"
                :placeholder="t('album_content_setting.placeholder_album_desc')"
                :rows="2"
              />
            </plv-form-item>
            <plv-form-item
              :label="t('album_content_setting.label_button_text')"
            >
              <plv-input
                v-model="appearanceForm.coverBtnTip"
                :placeholder="
                  t('album_content_setting.placeholder_button_text')
                "
              />
            </plv-form-item>
            <plv-form-item
              :label="t('album_content_setting.label_theme_color')"
            >
              <plv-color-picker v-model="appearanceForm.themeColor" />
            </plv-form-item>
            <plv-form-item>
              <cuplayer-button
                width="96px"
                type="normal"
                @click="handleSaveAppearance"
              >
                {{ t('album_content_setting.btn_save') }}
              </cuplayer-button>
            </plv-form-item>
          </plv-form>
          <div class="album-preview">
            <iframe
              id="preview"
              name="previewIframe"
              :src="previewUrl"
              seamless
            ></iframe>
          </div>
        </div>
      </plv-tab-pane>
    </plv-tabs>

    <!-- 创建分组弹窗 -->
    <add-item-dialog
      :value="showCreateGroupDialog"
      :title="t('album_content_setting.dialog_create_group_title')"
      width="600px"
      :placeholder="t('album_content_setting.dialog_group_placeholder')"
      :confirm-text="t('album_content_setting.dialog_confirm')"
      :maxlength="50"
      :loading="createGroupLoading"
      @confirm="handleCreateGroup"
      @update:value="showCreateGroupDialog = $event"
    />

    <!-- 视频选择弹窗 -->
    <video-select-dialog
      :value="showVideoSelectDialog"
      :excluded-video-ids="currentGroupExtVideos"
      @confirm="handleVideoSelect"
      @cancel="handleVideoSelectCancel"
      @update:value="showVideoSelectDialog = $event"
    />

    <video-select-dialog
      :value="showSettingVideoSelectDialog"
      :title="t('album_content_setting.title_select_video')"
      mode="single"
      @confirm="handleSettingVideoSelect"
      @update:value="showSettingVideoSelectDialog = $event"
    />
  </div>
</template>

<script lang="ts" setup>
import Vue, {
  ref,
  reactive,
  onMounted,
  computed,
  nextTick,
  Ref,
  watch
} from 'vue';
import { useRoute } from '@/hooks/use-router';
import {
  createAlbumGroupApi,
  getAlbumGroupsApi,
  deleteAlbumGroupApi,
  getGroupVideosApi,
  removeVideoFromGroupApi,
  updateAlbumApi,
  addVideosToGroupApi,
  moveVideoApi
} from '@/apis/album';
import type {
  CreateAlbumGroupDto,
  AlbumGroup,
  AlbumInfo,
  AddVideosToGroupDto,
  MoveVideoDto
} from '@/types/secure-video';
import AddItemDialog from '@/components/AddItemDialog.vue';
import VideoSelectDialog from '@/components/VideoSelectDialog.vue';
import { plvConfirm } from '@/tools/components';
import {
  Tabs as PlvTabs,
  TabPanel as PlvTabPane,
  Form as PlvForm,
  FormItem as PlvFormItem,
  Input as PlvInput,
  RadioGroup as PlvRadioGroup,
  Radio as PlvRadio,
  Alert as PlvAlert,
  Icon as PlvIcon,
  Loading as PlvLoading,
  ColorPicker as PlvColorPicker,
  Toast,
  Textarea as PlvTextarea
} from '@polyv/polyv-ui/lib-admin';
import VideoPreviewPlayer from '@/pages/secure-video/components/video-preview-player.vue';
import { getVideoCover, getVideoId } from '@/tools/common';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import ImageSelector from '@/components/image-selector/image-selector.vue';
import router from '@/router';
import { useI18n } from '@/intl/i18n';
import { buildAlbumShareUrl } from '@/utils/resolveWatchShareBaseUrl';

interface AlbumExt {
  align: 'center' | 'left' | 'right';
  bgColor: 'black' | 'white' | 'transparent';
  coverBtnTip: string;
  coverContent: string;
  coverType: 'image' | 'video';
  describ: string;
  themeColor: string;
  titleShowFlag: 'Y' | 'N';
}

const route = useRoute();
const { t } = useI18n();
const activeTab = ref('content');

// 创建分组相关状态
const showCreateGroupDialog = ref(false);
const createGroupLoading = ref(false);
const loadingGroups = ref(false);

// 视频选择对话框相关状态
const showVideoSelectDialog = ref(false);
const currentGroupId = ref<string>('');
const currentGroupExtVideos = ref<string[]>([]);

// 分组视频加载状态 - 使用 reactive 来确保响应式
const loadingGroupVideos = reactive<Record<number, boolean>>({});

const contentData = reactive({
  album: {} as AlbumInfo,
  groups: [] as Array<{
    id: number;
    title: string;
    isCollapsed: boolean;
    isLoad: boolean;
    ext: any; // 保存原始的ext字段
    videos: Array<{
      title: string;
      duration: string;
      id: string;
      thumbnail: string;
    }>;
  }>
});

const appearanceForm = ref({
  albumId: '',
  title: '',
  describ: '',
  coverType: 'image',
  coverContent: '',
  coverBtnTip: '',
  themeColor: '',
  bgColor: 'black',
  align: 'center',
  titleShowFlag: 'N'
}) as Ref<{ albumId: string; title: string } & AlbumExt>;

// 获取专辑ID（从路由参数中获取）
const albumId = computed(() => {
  return (route.params.id as string) || (route.query.albumId as string);
});

// 预览URL（经 cuplayer-watch 反代 share.plvideo.cn）
const previewUrl = ref('');

async function refreshPreviewUrl() {
  if (!albumId.value) {
    previewUrl.value = '';
    return;
  }
  previewUrl.value = await buildAlbumShareUrl(albumId.value);
}

const handleBack = () => {
  router.push('/secure/album');
};

// 加载分组视频列表
const loadGroupVideos = async (groupId: number) => {
  if (loadingGroupVideos[groupId]) {
    return;
  }
  Vue.set(loadingGroupVideos, groupId, true);

  try {
    const response = await getGroupVideosApi(groupId);

    // 找到对应的分组并更新视频列表
    const groupIndex = contentData.groups.findIndex((g) => g.id === groupId);

    if (groupIndex !== -1) {
      // 更新分组视频列表
      const videos =
        response.videos?.map((video) => ({
          title: video.title,
          duration: video.durationFormatted,
          id: getVideoId(video.videoPoolId),
          thumbnail: getVideoCover(video.coverImage)
        })) || [];

      contentData.groups[groupIndex].videos = videos;
    }
  } catch (error) {
    Toast.error(t('album_content_setting.toast_load_group_videos_failed'));
  } finally {
    Vue.set(loadingGroupVideos, groupId, false);

    // 强制触发响应式更新
    await nextTick();
  }
};

// 加载专辑分组列表
const loadAlbumGroups = async () => {
  if (!albumId.value) {
    Toast.error(t('album_content_setting.toast_album_id_missing'));
    return;
  }

  loadingGroups.value = true;
  try {
    const response = await getAlbumGroupsApi(albumId.value);
    const groups = Array.isArray(response?.groups) ? response.groups : [];

    // 将API返回的数据转换为组件需要的格式
    contentData.groups = groups.map(
      (group: AlbumGroup, index: number) => ({
        id: group.id,
        title: group.title,
        isCollapsed: index !== 0, // 第一个分组默认展开，其他分组默认折叠
        ext: group.ext, // 保存原始的ext字段
        isLoad: !!group.videos?.length,
        videos:
          group.videos?.map((video) => ({
            title: video.title,
            duration: video.durationFormatted,
            id: getVideoId(video.videoPoolId),
            thumbnail: getVideoCover(video.coverImage)
          })) || []
      })
    );
    // 专辑信息
    const album = response?.album;
    let albumExt: Partial<AlbumExt> = {};
    try {
      const parsed = album?.ext ? JSON.parse(album.ext) : {};
      albumExt =
        parsed && typeof parsed === 'object' ? (parsed as AlbumExt) : {};
    } catch {
      albumExt = {};
    }
    appearanceForm.value = {
      albumId: album?.albumId || String(albumId.value || ''),
      title: album?.title || '',
      describ: albumExt.describ || '',
      coverType: albumExt.coverType || 'image',
      coverContent: albumExt.coverContent || '',
      coverBtnTip: albumExt.coverBtnTip || '',
      themeColor: albumExt.themeColor || '#0F766E',
      bgColor: albumExt.bgColor || 'black',
      align: albumExt.align || 'center',
      titleShowFlag: albumExt.titleShowFlag || 'N'
    };
  } catch (error) {
    Toast.error(t('album_content_setting.toast_load_groups_failed'));
    // eslint-disable-next-line no-console
    console.error('加载专辑分组失败:', error);
  } finally {
    loadingGroups.value = false;
  }
};

onMounted(() => {
  if (route.query.tab) {
    activeTab.value = route.query.tab as string;
  }
  void refreshPreviewUrl();
  // 加载专辑分组列表
  loadAlbumGroups();
});

watch(albumId, () => {
  void refreshPreviewUrl();
});

// 创建分组
const handleCreateGroup = async (title: string) => {
  if (!title.trim()) {
    Toast.warning(t('album_content_setting.toast_group_title_required'));
    return;
  }

  if (!albumId.value) {
    Toast.error(t('album_content_setting.toast_album_id_missing'));
    return;
  }

  createGroupLoading.value = true;
  try {
    const data: CreateAlbumGroupDto = {
      albumId: albumId.value,
      title: title.trim()
    };

    await createAlbumGroupApi(data);

    // 创建成功后重新加载分组列表
    await loadAlbumGroups();

    Toast.success(t('album_content_setting.toast_create_group_success'));
    showCreateGroupDialog.value = false;
  } catch (error) {
    Toast.error(t('album_content_setting.toast_create_group_failed'));
  } finally {
    createGroupLoading.value = false;
  }
};

// 处理分组点击事件
const handleGroupClick = async (group: {
  id: number;
  isLoad: boolean;
  isCollapsed: boolean;
  videos?: Array<{
    title: string;
    duration: string;
    id: string;
    thumbnail: string;
  }>;
}) => {
  // 切换折叠状态
  group.isCollapsed = !group.isCollapsed;

  if (group.isLoad) {
    return;
  }

  // 如果分组展开且没有videos字段，则加载视频列表
  if (!group.isCollapsed && (!group.videos || group.videos.length === 0)) {
    await loadGroupVideos(group.id);
    group.isLoad = true;
  }
};

// 打开创建分组弹窗
const openCreateGroupDialog = () => {
  showCreateGroupDialog.value = true;
};

// 打开视频选择弹窗
const openVideoSelectDialog = async (groupId: number) => {
  currentGroupId.value = groupId.toString();

  // 找到当前分组并解析其ext字段
  const currentGroup = contentData.groups.find((group) => group.id === groupId);
  if (currentGroup) {
    if (!currentGroup.videos.length) {
      await loadGroupVideos(groupId);
    }
    currentGroupExtVideos.value = currentGroup.videos?.map((v) => v.id) || [];
  } else {
    currentGroupExtVideos.value = [];
  }
  showVideoSelectDialog.value = true;
};

// 处理视频选择确认
const handleVideoSelect = async (videoIds: string[]) => {
  if (videoIds.length === 0) {
    Toast.warning(t('album_content_setting.toast_select_videos'));
    return;
  }

  // 过滤掉已经添加过的视频，只保留新选择的视频
  const newSelectedVideos = videoIds.filter(
    (videoId) => !currentGroupExtVideos.value?.includes(videoId)
  );

  if (newSelectedVideos.length === 0) {
    Toast.warning(t('album_content_setting.toast_no_new_videos'));
    showVideoSelectDialog.value = false;
    return;
  }

  try {
    const data: AddVideosToGroupDto = {
      id: Number(currentGroupId.value),
      vids: newSelectedVideos.join(',')
    };

    await addVideosToGroupApi(data);

    Toast.success(
      t('album_content_setting.toast_add_videos_success', {
        count: newSelectedVideos.length
      })
    );
    showVideoSelectDialog.value = false;

    // 重新加载当前分组的视频列表
    if (currentGroupId.value) {
      const groupId = Number(currentGroupId.value);
      await loadGroupVideos(groupId);
    }
  } catch (error) {
    Toast.error(t('album_content_setting.toast_add_videos_failed'));
  }
};

// 处理视频选择取消
const handleVideoSelectCancel = () => {
  showVideoSelectDialog.value = false;
};

// 删除分组
const handleDeleteGroup = async (groupId: number, groupTitle: string) => {
  try {
    await plvConfirm({
      message: t('album_content_setting.confirm_delete_group', {
        title: groupTitle
      }),
      width: '400px'
    });

    // 执行删除操作
    await deleteAlbumGroupApi(groupId);

    // 删除成功后重新加载分组列表
    await loadAlbumGroups();

    Toast.success(t('album_content_setting.toast_delete_group_success'));
  } catch (error: any) {
    if (error.isCancelBtn || error.isCloseIcon) {
      return;
    }
    Toast.error(t('album_content_setting.toast_delete_group_failed'));
  }
};

// 移除视频
const handleRemoveVideo = async (
  groupId: number,
  videoId: string,
  videoTitle: string
) => {
  try {
    await plvConfirm({
      message: t('album_content_setting.confirm_remove_video', {
        title: videoTitle
      }),
      width: '400px'
    });

    // 执行移除操作
    await removeVideoFromGroupApi({
      id: groupId,
      vid: videoId
    });

    // 移除成功后只重新加载当前分组的视频列表
    await loadGroupVideos(groupId);

    Toast.success(t('album_content_setting.toast_remove_video_success'));
  } catch (error: any) {
    // 用户取消移除或其他错误
    if (error.isCancelBtn || error.isCloseIcon) {
      return;
    }
    Toast.error(t('album_content_setting.toast_remove_video_failed'));
  }
};

async function handleSaveAppearance() {
  await updateAlbumApi(appearanceForm.value);
  Toast.success(t('album_content_setting.toast_save_success'));
}

const showSettingVideoSelectDialog = ref(false);
const handleSettingVideoSelect = (videoIds: string[]) => {
  if (videoIds.length === 0) {
    Toast.warning(t('album_content_setting.toast_select_cover_video'));
    return;
  }
  appearanceForm.value.coverContent = videoIds[0];
  showSettingVideoSelectDialog.value = false;
};

// 拖拽相关状态
const dragState = reactive({
  isDragging: false,
  draggedVideo: null as {
    groupId: number;
    videoId: string;
    videoIndex: number;
  } | null,
  draggedOverElement: null as HTMLElement | null
});

// 拖拽开始
const handleDragStart = (event: DragEvent) => {
  const target = event.target as HTMLElement;
  const videoItem = target.closest('.video-item') as HTMLElement;

  if (!videoItem) return;

  const groupId = parseInt(videoItem.dataset.groupId || '0');
  const videoId = videoItem.dataset.videoId || '';
  const videoIndex = parseInt(videoItem.dataset.videoIndex || '0');

  dragState.isDragging = true;
  dragState.draggedVideo = { groupId, videoId, videoIndex };

  // 设置拖拽效果
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', '');
  }

  // 添加拖拽样式
  videoItem.classList.add('dragging');
};

// 拖拽悬停
const handleDragOver = (event: DragEvent) => {
  event.preventDefault();

  if (!dragState.isDragging || !dragState.draggedVideo) {
    return;
  }

  const target = event.target as HTMLElement;
  const targetVideoItem = target.closest('.video-item') as HTMLElement;

  if (!targetVideoItem) {
    return;
  }

  // 清除之前的拖拽样式
  document.querySelectorAll('.video-item').forEach((item) => {
    item.classList.remove('drag-over-before', 'drag-over-after');
  });

  if (dragState.draggedVideo.videoId === targetVideoItem.dataset.videoId) {
    return;
  }

  const targetGroupId = parseInt(targetVideoItem.dataset.groupId || '0');
  const { groupId: fromGroupId, videoIndex: fromVideoIndex } =
    dragState.draggedVideo;

  // 判断拖拽方向逻辑（统一使用绿色样式）
  if (fromGroupId !== targetGroupId) {
    // 跨分组拖拽：横线固定在上方（绿色）
    targetVideoItem.classList.add('drag-over-before');
  } else {
    // 同分组拖拽
    const targetVideoIndex = parseInt(
      targetVideoItem.dataset.videoIndex || '0'
    );

    if (fromVideoIndex > targetVideoIndex) {
      // 向上移动（从下方移动到上方）：横线出现在目标元素的上方（绿色）
      targetVideoItem.classList.add('drag-over-before');
    } else {
      // 向下移动（从上方移动到下方）：横线出现在目标元素的下方（绿色）
      targetVideoItem.classList.add('drag-over-after');
    }
  }

  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
};

// 拖拽放置
const handleDrop = async (event: DragEvent) => {
  event.preventDefault();

  if (!dragState.isDragging || !dragState.draggedVideo) {
    return;
  }

  const target = event.target as HTMLElement;
  const targetVideoItem = target.closest('.video-item') as HTMLElement;

  if (!targetVideoItem) {
    return;
  }

  const targetGroupId = parseInt(targetVideoItem.dataset.groupId || '0');
  const targetVideoId = targetVideoItem.dataset.videoId || '';
  const targetVideoIndex = parseInt(targetVideoItem.dataset.videoIndex || '0');

  const {
    groupId: fromGroupId,
    videoId: draggedVideoId,
    videoIndex: fromVideoIndex
  } = dragState.draggedVideo;

  // 如果是同一个视频，不需要移动
  if (fromGroupId === targetGroupId && draggedVideoId === targetVideoId) {
    return;
  }

  // 计算新的插入位置
  let newIndex = targetVideoIndex;

  if (fromGroupId !== targetGroupId) {
    // 跨分组拖拽：固定插入到目标元素之前
    newIndex = targetVideoIndex;
  } else {
    // 同分组拖拽
    if (fromVideoIndex > targetVideoIndex) {
      // 向上移动：插入到目标元素之前
      newIndex = targetVideoIndex;
    } else {
      // 向下移动：插入到目标元素之后
      newIndex = targetVideoIndex + 1;
    }
  }

  // 如果是同一分组内的拖拽，需要调整索引
  if (fromGroupId === targetGroupId) {
    if (fromVideoIndex < newIndex) {
      newIndex--; // 如果从前面拖到后面，目标索引需要减1
    }
  }

  // 创建移动数据
  const moveData: MoveVideoDto = {
    from: fromGroupId,
    target: targetGroupId,
    vid: draggedVideoId,
    targetVid: targetVideoId
  };

  try {
    await moveVideoApi(moveData);

    // 移动成功后重新加载分组列表
    await loadAlbumGroups();

    Toast.success(t('album_content_setting.toast_move_video_success'));
  } catch (error) {
    Toast.error(t('album_content_setting.toast_move_video_failed'));
    // 重新加载以恢复原始状态
    await loadAlbumGroups();
  }
};

// 拖拽结束
const handleDragEnd = (event: DragEvent) => {
  event.preventDefault();

  // 清理拖拽状态
  dragState.isDragging = false;
  dragState.draggedVideo = null;
  dragState.draggedOverElement = null;

  // 移除所有拖拽相关样式
  document.querySelectorAll('.video-item').forEach((el) => {
    el.classList.remove(
      'dragging',
      'drag-over',
      'drag-over-before',
      'drag-over-after'
    );
  });
};
</script>

<style lang="scss" scoped>
/* 操作按钮样式 */
.action-buttons {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

/* 添加视频按钮样式 */
.add-video-btn {
  margin-top: 16px;
}

/* 空状态样式 */
.empty-state {
  text-align: center;
  padding: 40px 0;
  color: #64748B;
}

/* 加载状态样式 */
.loading-state {
  text-align: center;
  padding: 40px 0;
  color: #475569;
}

.album-setting-container {
  background: #FFFFFF;
  padding: 20px;
  border-radius: 5px;
  height: 100%;
}

.album-setting-back {
  position: absolute;
  right: 40px;
}

.appearance-setting {
  padding-top: 20px;
  display: flex;
  gap: 50px;

  .plv-form {
    flex: 3;
  }

  .album-preview {
    flex: 7;
    height: 700px;
  }

  .image-upload {
    margin-top: 10px;
  }

  .video-preview-player {
    width: 230px;
    height: 135px;
    margin-top: 10px;
  }
}

:deep(.plv-tabs) {
  height: 100%;
  overflow: hidden;
  padding: 0 0 30px;
}

:deep(.plv-tabs__panel) {
  height: 100%;
  overflow: auto;
}

.album-setting-content {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: auto;

  .actions {
    margin: 20px 0;
  }

  .content-setting {
    .groups-tip {
      background-color: #FFF7ED;
      border: 1px solid #C2410C;
      border-radius: 5px;
      line-height: 24px;
      padding: 10px;
      color: #64748B;
      font-weight: 400;
      margin-bottom: 10px;
    }

    .loading-container {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px;
      color: #475569;
      overflow: auto;

      span {
        margin-left: 8px;
      }
    }

    .group-item {
      margin-bottom: 20px;
      border: 1px solid #F1F5F9;
      border-radius: 4px;
    }

    .group-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 15px;
      background-color: #F8FAFC;
      border-bottom: 1px solid #F1F5F9;
      cursor: pointer;
    }

    .group-header-left {
      display: flex;
      align-items: center;
    }

    .collapse-icon {
      margin-right: 8px;
      transition: transform 0.2s ease-in-out;

      &.is-collapsed {
        transform: rotate(-90deg);
      }
    }

    .group-title {
      font-weight: bold;
    }

    .video-list {
      padding: 0 15px;
    }

    .video-list-container {
      min-height: 50px;
    }

    .video-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 15px 0;
      border-bottom: 1px solid #F1F5F9;
      cursor: move;
      transition: all 0.1s ease;
      position: relative;

      &:last-child {
        border-bottom: none;
      }

      &:hover {
        background-color: #F8FAFC;
      }

      &.dragging {
        opacity: 0.5;
        background-color: #F8FAFC;
        border: 2px dashed #0F766E;
      }

      &.drag-over-before {
        border-top: 3px solid #0F766E;
        margin-top: 10px;
        background-color: #F8FAFC;

        &::before {
          content: '';
          position: absolute;
          top: -3px;
          left: 0;
          right: 0;
          height: 3px;
          background-color: #0F766E;
        }
      }

      &.drag-over-after {
        border-bottom: 3px solid #0F766E;
        margin-bottom: 10px;
        background-color: #F8FAFC;

        &::after {
          content: '';
          position: absolute;
          bottom: -3px;
          left: 0;
          right: 0;
          height: 3px;
          background-color: #0F766E;
        }
      }
    }

    .video-info {
      display: flex;
      align-items: center;
      flex: 1;
    }

    .drag-handle {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      margin-right: 10px;
      cursor: grab;
      color: #64748B;
      transition: color 0.1s ease;

      &:hover {
        color: #475569;
      }

      &:active {
        cursor: grabbing;
      }
    }

    .drag-icon {
      font-size: 14px;
    }

    .thumbnail {
      width: 100px;
      height: 56px;
      border-radius: 4px;
      margin-right: 15px;
    }

    .video-details {
      .video-title {
        font-size: 14px;
        color: #172554;
      }

      .video-meta {
        font-size: 12px;
        color: #64748B;
        margin-top: 5px;
      }
    }

    .loading-videos {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px 0;
      color: #475569;

      span {
        margin-left: 8px;
      }
    }

    .empty-videos {
      text-align: center;
      padding: 40px 0;
      color: #64748B;
      font-size: 14px;
    }
  }
}

.group-radio {
  height: 40px;
  display: flex;
  align-items: center;
}

.video-cover-list {
  display: flex;
  flex-wrap: wrap;

  li {
    position: relative;
    width: 132px;
    height: 74.25px;
    margin-right: 10px;
    margin-bottom: 20px;
    background: #E2E8F0;
    background-size: cover;
    background-repeat: no-repeat;
    border-radius: 2px;
    display: inline-block;
    vertical-align: top;

    &::after {
      display: none;
      content: '';
      position: absolute;
      inset: 0;
      cursor: pointer;
      background: rgb(23 37 84 / 20%) no-repeat center;
      background-size: 40%;
    }

    &:hover {
      &::after {
        display: inline-block;
      }
    }
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 5px;
  }
}

#preview {
  width: 100%;
  height: 100%;
}
</style>
