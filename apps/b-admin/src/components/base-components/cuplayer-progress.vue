<script lang="ts" setup>
import type { PropType } from 'vue';
import { useI18n } from '@/intl/i18n';

defineProps({
  status: {
    type: String,
    default: ''
  },
  showText: {
    type: Boolean as PropType<boolean>,
    default: false
  },
  percentage: {
    type: Number as PropType<number>,
    default: 0,
    validator: (val: number) => val >= 0 && val <= 100
  }
});

const { t } = useI18n();
</script>

<template>
  <div class="plv-progress-bar-container">
    <div
      class="plv-progress-bar"
      :style="{
        backgroundColor: '#F8FAFC',
        height: '6px',
        borderRadius: '3px',
        overflow: 'hidden',
        position: 'relative',
        verticalAlign: 'middle',
        display: 'inline-block',
        width: '100%'
      }"
    >
      <div
        class="plv-progress-bar__inner"
        :style="{
          width: percentage + '%',
          backgroundColor: '#0F766E',
          height: '100%',
          borderRadius: '3px',
          transition: 'width 0.6s ease'
        }"
      ></div>
    </div>
    <div v-if="showText && ['error', 'paused', 'cancelled'].includes(status)" class="plv-progress-bar__text" role="status">
      {{ t('video_upload.progress_' + status) }}
    </div>
    <div v-else-if="showText && (percentage < 100 || (status && status !== 'done'))" class="plv-progress-bar__text">
      {{ percentage.toFixed(2) }}%
    </div>
    <div v-else-if="showText && percentage >= 100" class="plv-progress-bar__text">
      {{ t('video_upload.progress_completed') }}
    </div>
  </div>
</template>

<style scoped>
.plv-progress-bar-container {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.plv-progress-bar {
  background-color: #F8FAFC;
  height: 6px;
  border-radius: 3px;
  overflow: hidden;
  position: relative;
  vertical-align: middle;
  display: inline-block;
  width: 100%;
}

.plv-progress-bar__inner {
  background-color: #0F766E;
  height: 100%;
  border-radius: 3px;
  transition: width 0.6s ease;
}

.plv-progress-bar__text {
  min-width: 50px;
  flex-shrink: 0;
}
</style>
