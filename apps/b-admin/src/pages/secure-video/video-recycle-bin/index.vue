<template>
  <div class="video-recycle-bin-page">
    <secure-page-panel>
      <page-section-header>
        <template #title>
          <div class="recycle-header-title-wrap">
            <h2 class="recycle-header-title">
              {{ t('video_list.recycle_list_title') }}
            </h2>
            <span class="recycle-header-count">{{ listTotal }}</span>
          </div>
        </template>
        <template #actions>
          <cuplayer-button type="operate" @click="handleRestoreVideo">
            {{ t('video_list.recycle_restore') }}
          </cuplayer-button>
          <cuplayer-button type="delete" @click="handleDeleteVideo">
            {{ t('video_list.recycle_permanent_delete') }}
          </cuplayer-button>
        </template>
      </page-section-header>
      <div class="recycle-main">
        <cuplayer-video-list
          ref="videoListRef"
          hide-page-title-row
          :need-action-column="false"
          :show-select-all="false"
          :request-params="{
            status: -1
          }"
          @total-change="listTotal = $event"
        />
      </div>
    </secure-page-panel>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import CuplayerVideoList from '@/pages/secure-video/components/video-list.vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { useVideoRecycleBin } from './use-video-recycle-bin';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();
const listTotal = ref(0);
const { videoListRef, handleRestoreVideo, handleDeleteVideo } =
  useVideoRecycleBin();
</script>

<style scoped lang="scss">
.video-recycle-bin-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.video-recycle-bin-page :deep(.secure-page-panel) {
  flex: 1;
  min-height: 0;
}

.recycle-header-title-wrap {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 20px;
}

.recycle-header-title {
  margin: 0;
  color: #475569;
  font-size: 18px;
  font-weight: 600;
  line-height: 25px;
}

.recycle-header-count {
  margin: 0;
  color: #475569;
  font-size: 18px;
  font-weight: 600;
  line-height: 25px;
}

.recycle-main {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

@media (max-width: 900px) {
  .video-recycle-bin-page,
  .video-recycle-bin-page :deep(.secure-page-panel) {
    height: auto;
  }

  .recycle-main {
    overflow: visible;
  }

  .video-recycle-bin-page :deep(.page-section-header__actions) {
    flex-wrap: wrap;
  }
}
</style>
