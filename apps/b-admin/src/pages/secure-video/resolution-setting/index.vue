<template>
  <unify-dialog
    v-if="video"
    :value="value"
    :video="video"
    :title="t('video_resolution_setting.dialog_title')"
    @change="onVisibleChange"
  >
    <!-- 右侧设置面板 -->
    <div class="right-section">
      <!-- 默认播放画质 -->
      <div class="setting-item">
        <label class="setting-label">
          {{ t('video_resolution_setting.label_quality') }}
        </label>
        <plv-select
          v-model="defaultQuality"
          size="small"
          class="quality-select"
        >
          <plv-select-option
            v-for="item in qualityOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          ></plv-select-option>
        </plv-select>
        <cuplayer-button @click="saveResolutionSetting">
          {{ t('video_resolution_setting.btn_save') }}
        </cuplayer-button>
      </div>

      <!-- 视频原始大小 -->
      <div class="setting-item">
        <label class="setting-label">
          {{ t('video_resolution_setting.label_size') }}
        </label>
        <span class="setting-value">{{ formatBytes(video.size) }}</span>
      </div>

      <!-- 播放流量参考 -->
      <div class="setting-item">
        <label class="setting-label align-start">
          {{ t('video_resolution_setting.label_traffic') }}
        </label>
        <div class="traffic-reference">
          <div
            v-for="(item, index) in videoList"
            :key="index"
            class="traffic-item"
          >
            <span class="df-label">{{ item.dfLabel }}</span>
            <span class="quality-tag" @click="previewVideo(item.df)">
              {{ t('video_resolution_setting.preview_link') }}
            </span>
            <span class="resolution">{{ item.resolution }}</span>
            <span class="bitrate">{{ item.outBr }}</span>
            <span class="size">
              {{ formatBytes(item.size) }}
            </span>
          </div>
        </div>
      </div>

      <!-- 提示说明 -->
      <div class="setting-item">
        <label class="setting-label">
          {{ t('video_resolution_setting.label_hint_title') }}
        </label>
        <div class="hint-text">
          {{ t('video_resolution_setting.hint_body') }}
        </div>
      </div>

      <!-- 视频观看链接地址 -->
      <div class="setting-item">
        <label class="setting-label">
          {{ t('video_resolution_setting.label_watch_link') }}
        </label>
        <div class="link-container">
          <cuplayer-link
            width="500px"
            :link="videoUrl"
            :need-blank="true"
          ></cuplayer-link>
        </div>
      </div>
      <div class="setting-item">
        <cuplayer-button
          type="operate"
          class="copy-btn"
          @click="copyVideoUrl(videoUrl)"
        >
          {{ t('video_resolution_setting.btn_copy_link') }}
        </cuplayer-button>
      </div>
      <plv-dialog
        v-model="previewVisible"
        :title="t('video_resolution_setting.preview_title')"
        width="800px"
      >
        <!-- 视频预览：容器比例跟所选画质分辨率走，避免竖屏被锁成 16:9 -->
        <div class="video-preview-container" :style="previewContainerStyle">
          <video-preview-player
            v-if="video"
            ref="videoPreviewPlayer"
            :video-id="video.video_pool_id"
            :df="targetDf"
            embed
          ></video-preview-player>
        </div>
      </plv-dialog>
    </div>
  </unify-dialog>
</template>

<script setup lang="ts">
import {
  Dialog as PlvDialog,
  Select as PlvSelect,
  SelectOption as PlvSelectOption,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import type { GetVideoListItem } from '@/types/secure-video';
import { ref, computed, watch } from 'vue';
import { formatBytes } from '@/tools/formatBytes';
import { parseCsvList } from '@/tools/parse-csv-list';
import { resolutionAspectPair } from '@/tools/parse-wxh-resolution';
import CuplayerLink from '@/components/base-components/cuplayer-link.vue';
import { copyTextToClipboard, getViewLink, getVideoId } from '@/tools/common';
import VideoPreviewPlayer from '@/pages/secure-video/components/video-preview-player.vue';
import UnifyDialog from '@/pages/secure-video/unify-dialog/index.vue';
import { savePlayProfileApi } from '@/apis/secure-video';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

interface Props {
  value: boolean;
  video: GetVideoListItem;
}

const props = defineProps<Props>();
const emit = defineEmits(['input']);

const qualityOptions = computed(() => [
  {
    label: t('video_resolution_setting.quality_sd'),
    value: '1'
  },
  {
    label: t('video_resolution_setting.quality_hd'),
    value: '2'
  },
  {
    label: t('video_resolution_setting.quality_uhd'),
    value: '3'
  }
]);
const defaultQuality = ref(
  props.video?.ext?.my_br || qualityOptions.value[0].value
);
watch(
  () => props.video,
  (newVal) => {
    defaultQuality.value = newVal?.ext?.my_br || qualityOptions.value[0].value;
  }
);

const videoList = computed(() => {
  const opts = qualityOptions.value;
  // 未编码完成的视频 ext 里没有 out_br / resolution，不能裸 .split（会整个弹窗崩溃）
  const ext = props.video?.ext;
  const outBr = parseCsvList(ext?.out_br);
  const resolution = parseCsvList(ext?.resolution);
  const sizeList = [ext?.filesize1, ext?.filesize2, ext?.filesize3];
  const targetList = resolution.map((item, index) => {
    return {
      outBr: outBr[index] ? `${outBr[index]}kbps` : '',
      resolution: item,
      href: `/secure/video/preview?vid=${getVideoId(props.video.video_pool_id)}&df=${index + 1}`,
      size: sizeList[index],
      df: index + 1,
      dfLabel: opts[index]?.label ?? ''
    };
  });
  return targetList;
});

const videoUrl = computed(() => getViewLink(props.video.video_pool_id));

function onVisibleChange(val: boolean) {
  emit('input', val);
}

function copyVideoUrl(text: string) {
  copyTextToClipboard(text).then((ok) => {
    if (ok) {
      Toast.success(t('video_resolution_setting.toast_copy_ok'));
    }
  });
}

const targetDf = ref(0);
const previewVisible = ref(false);
const videoPreviewPlayer = ref();
function previewVideo(df: number) {
  previewVisible.value = true;
  targetDf.value = df;
}

const previewAspect = computed(() => {
  const item = videoList.value.find((row) => row.df === targetDf.value);
  return resolutionAspectPair(item?.resolution);
});

const previewContainerStyle = computed(() => ({
  '--preview-ar-w': String(previewAspect.value.w),
  '--preview-ar-h': String(previewAspect.value.h)
}));

async function saveResolutionSetting() {
  await savePlayProfileApi({
    vid: props.video.video_pool_id,
    definition: defaultQuality.value
  });
  Toast.success(t('video_resolution_setting.toast_save_ok'));
}

watch(
  () => previewVisible.value,
  () => {
    if (!previewVisible.value) {
      videoPreviewPlayer.value.pausePlayer();
    }
  }
);
</script>

<style scoped lang="scss">
.right-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;

  .setting-item {
    display: flex;
    align-items: center;
    gap: 8px;

    .align-start {
      align-self: flex-start;
    }

    .setting-label {
      font-size: 14px;
      font-weight: 500;
      color: #172554;
    }

    .setting-value {
      font-size: 14px;
      color: #475569;
    }

    .quality-select {
      width: 200px;
    }

    .traffic-reference {
      display: flex;
      flex-direction: column;
      gap: 8px;

      .traffic-item {
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 13px;
        color: #475569;

        .quality-tag {
          background: #F1F5F9;
          padding: 2px 6px;
          border-radius: 2px;
          font-size: 14px;
          font-weight: 400;
          color: #0F766E;
          min-width: 40px;
          text-align: center;
          cursor: pointer;
        }

        .resolution {
          min-width: 80px;
        }

        .bitrate {
          min-width: 70px;
        }

        .size {
          color: #64748B;
        }
      }
    }

    .hint-text {
      font-size: 13px;
      color: #475569;
      line-height: 1.5;
      background: #FFF7ED;
      padding: 12px;
      border-radius: 4px;
    }

    .link-container {
      display: flex;
      flex-direction: column;
      gap: 12px;

      .link-input {
        flex: 1;
      }
    }
    .copy-btn {
      width: 100px;
      white-space: nowrap;
      margin-left: 95px;
    }
  }
}

.video-preview-container {
  position: relative;
  width: min(
    100%,
    calc(70vh * var(--preview-ar-w, 16) / var(--preview-ar-h, 9))
  );
  max-height: 70vh;
  aspect-ratio: var(--preview-ar-w, 16) / var(--preview-ar-h, 9);
  margin: 0 auto;
  background: #172554;
  overflow: hidden;
}

.video-preview-container :deep(.video-preview-player) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
</style>
