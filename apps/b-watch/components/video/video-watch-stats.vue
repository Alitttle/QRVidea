<template>
  <div
    v-if="visible"
    class="video-watch-stats"
    :class="{ 'video-watch-stats--overlay': overlay }"
  >
    <span v-if="showPlays" class="video-watch-stats__item">
      {{ t('viewCount', { count: playCount }) }}
    </span>
    <span v-if="showLikes" class="video-watch-stats__item">
      {{ t('likeCount', { count: likeCount }) }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useAppI18n } from '~/composables/useAppI18n';

withDefaults(
  defineProps<{
    overlay?: boolean;
  }>(),
  { overlay: false },
);

const { t } = useAppI18n();
const videoStore = useVideoStore();
const { videoDetail } = storeToRefs(videoStore);

const showPlays = computed(() => Boolean(videoDetail.value?.showViewersEnabled));
const showLikes = computed(() => Boolean(videoDetail.value?.showLikesEnabled));
const playCount = computed(() => Number(videoDetail.value?.playCount || 0));
const likeCount = computed(() => Number(videoDetail.value?.likeCount || 0));
const visible = computed(() => showPlays.value || showLikes.value);
</script>

<style scoped lang="scss">
.video-watch-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 13px;
  line-height: 1.4;
  color: #6b7280;
}

.video-watch-stats--overlay {
  position: absolute;
  left: 12px;
  bottom: 56px;
  z-index: 4;
  padding: 6px 10px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  pointer-events: none;
}
</style>
