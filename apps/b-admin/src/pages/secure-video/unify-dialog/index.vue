<template>
  <plv-dialog v-model="visible" :width="width" :title="dialogTitle">
    <div v-if="video" class="unify-dialog">
      <!-- 左侧视频预览和信息 -->
      <div class="left-section">
        <div class="video-preview">
          <img
            v-if="getVideoCover(video, true)"
            :src="getVideoCover(video, true)"
            :alt="video.title"
            class="video-img"
          />
          <div v-else class="video-img-empty" aria-hidden="true">
            <span>VIDEO</span>
          </div>
        </div>
        <div class="video-info">
          <div class="video-item video-title">{{ video.title }}</div>
          <div class="video-item video-duration">{{ video.ext.duration }}</div>
          <div class="video-item video-date">
            {{ formatTime(video.ptime) }}
          </div>
        </div>
      </div>
      <!-- 右侧表单和预览 -->
      <div class="right-section">
        <slot></slot>
      </div>
    </div>
  </plv-dialog>
</template>

<script setup lang="ts">
import { getVideoCover } from '@/tools/common';
import { formatTime } from '@/tools/formatBytes';
import { GetVideoListItem } from '@/types/secure-video';
import { Dialog as PlvDialog } from '@polyv/polyv-ui/lib-admin';
import { computed } from 'vue';
import { useI18n } from '@/intl/i18n';

interface Props {
  value: boolean; // 必传参数
  width?: string; // 可选参数
  title?: string; // 可选参数
  video?: GetVideoListItem;
}

const props = withDefaults(defineProps<Props>(), {
  width: '1100px',
  video: () =>
    ({
      ext: {}
    }) as GetVideoListItem
});
const { t } = useI18n();
const dialogTitle = computed(
  () => props.title ?? t('video_more_modal.unify_default_title')
);
const emit = defineEmits(['change']);

const visible = computed({
  get() {
    return props.value;
  },
  set(val) {
    emit('change', val);
  }
});
</script>

<style lang="scss" scoped>
.unify-dialog {
  display: flex;
  margin-bottom: 20px;
  gap: 12px;

  .left-section {
    flex: 6;
    display: flex;
    flex-direction: column;

    .video-item {
      color: #172554;
      margin-top: 5px;
    }

    .video-title {
      font-size: 16px;
      font-weight: 600;
      line-height: 26px;
    }

    .video-duration,
    .video-date {
      font-size: 14px;
      font-weight: normal;
      line-height: 26px;
    }
  }

  .right-section {
    flex: 12;
    border-left: 1px solid #E2E8F0;
    padding-left: 16px;
  }
}

.video-preview {
  width: 336px;
  height: 190px;
  border: 1px solid #F1F5F9;
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 16px;

  .video-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .video-img-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    background:
      radial-gradient(circle at 72% 22%, rgb(15 118 110 / 12%), transparent 38%),
      linear-gradient(135deg, #E7F5F3, #ffffff);
    color: #64748B;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.16em;
  }
}
</style>
