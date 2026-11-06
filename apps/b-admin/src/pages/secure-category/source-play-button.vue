<template>
  <cuplayer-button
    size="small"
    class="source-play-button"
    background="#FFF7ED"
    text-color="#DC2626"
  >
    {{ t('video_category_manage.source_play_badge') }}
  </cuplayer-button>
</template>

<script lang="ts" setup>
import cuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();
</script>

<style lang="scss" scoped>
.source-play-button {
  width: fit-content !important;
  height: auto !important;
  min-width: unset !important;
  font-size: 11px !important;
}
</style>
