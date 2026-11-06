<template>
  <iframe
    v-if="iframeSrc"
    :key="iframeSrc"
    class="video-preview-player"
    :src="iframeSrc"
    title="video preview"
    frameborder="0"
    allow="autoplay; fullscreen; encrypted-media"
    allowfullscreen
  ></iframe>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { getViewLink } from '@/tools/common';

const props = defineProps({
  videoId: {
    type: String,
    required: true
  },
  df: {
    type: Number,
    required: false,
    default: 1
  },
  /** 管理端画质预览：观看页走 iframe 铺满，不套手机布局 */
  embed: {
    type: Boolean,
    required: false,
    default: false
  }
});

/** 观看页嵌入：getViewLink 已含 /videos/{vid}_{首字母}，勿再拼 _q */
const iframeSrc = computed(() => {
  if (!props.videoId) {
    return '';
  }
  const url = getViewLink(props.videoId);
  if (!url) {
    return '';
  }
  const params = new URLSearchParams();
  if (props.df && props.df !== 1) {
    params.set('df', String(props.df));
  }
  if (props.embed) {
    params.set('preview', '1');
  }
  const query = params.toString();
  if (!query) {
    return url;
  }
  return `${url}${url.includes('?') ? '&' : '?'}${query}`;
});

const pausePlayer = () => {
  // iframe 无法直接 pause，销毁由父级切页处理
};

const destroyPlayer = () => {
  // iframe 随组件卸载自动销毁
};

defineExpose({
  pausePlayer,
  destroyPlayer
});
</script>

<style lang="scss" scoped>
.video-preview-player {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  background: #172554;
}
</style>
