<script lang="ts" setup>
import { computed, onMounted } from 'vue';
import { useI18n } from '@/intl/i18n';
import { useOverviewPlaybackStats } from '@/pages/overview/composables/useOverviewPlaybackStats';
import { formatPlaybackPercent } from '@/pages/overview/utils/playback-stats';

const VIDEO_MANAGE_HASH = '#/secure/video';

const { t } = useI18n();
const { topVideos, loading, error, loadTopVideos } = useOverviewPlaybackStats();

const rankedVideos = computed(() => {
  return topVideos.value.map((video, index) => ({
    ...video,
    rank: index + 1,
    completionRateText: formatPlaybackPercent(video.completionRate)
  }));
});

const openVideoManage = () => {
  window.location.hash = VIDEO_MANAGE_HASH;
};

onMounted(() => {
  loadTopVideos().catch(() => undefined);
});
</script>

<template>
  <section class="overview-ranking-tables-section">
    <header class="overview-ranking-tables-section__header">
      <h2 class="overview-ranking-tables-section__title">
        {{ t('page_overview.video_ranking_title') }}
      </h2>
    </header>

    <div class="overview-ranking-tables-section__body">
      <div v-if="error" class="overview-ranking-tables-section__message">
        {{ t('page_overview.load_failed') }}
      </div>
      <div
        v-else-if="loading && rankedVideos.length === 0"
        class="overview-ranking-tables-section__message"
      >
        {{ t('page_overview.loading') }}
      </div>
      <div
        v-else-if="rankedVideos.length === 0"
        class="overview-ranking-tables-section__empty"
      >
        {{ t('page_overview.empty_stats') }}
      </div>
      <div v-else class="overview-ranking-tables-section__table-wrap">
        <table class="overview-ranking-tables-section__table">
          <thead>
            <tr>
              <th>#</th>
              <th>{{ t('page_overview.video_title') }}</th>
              <th>{{ t('page_overview.playback_views') }}</th>
              <th>{{ t('page_overview.completion_rate') }}</th>
              <th>{{ t('page_overview.scan_count') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="video in rankedVideos" :key="video.videoId">
              <td>{{ video.rank }}</td>
              <td>
                <div class="overview-ranking-tables-section__video">
                  <img
                    v-if="video.coverUrl"
                    class="overview-ranking-tables-section__cover"
                    :src="video.coverUrl"
                    alt=""
                  />
                  <span
                    v-else
                    class="overview-ranking-tables-section__cover-empty"
                  >
                    {{ video.rank }}
                  </span>
                  <span class="overview-ranking-tables-section__video-title">
                    {{ video.title }}
                  </span>
                </div>
              </td>
              <td>{{ video.viewsInWeek.toLocaleString() }}</td>
              <td>{{ video.completionRateText }}</td>
              <td>--</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <button
      class="overview-ranking-tables-section__footer-link"
      type="button"
      @click="openVideoManage"
    >
      {{ t('page_overview.view_all_videos_link') }}
    </button>
  </section>
</template>

<style scoped lang="scss">
@use '../styles/panel' as panel;

.overview-ranking-tables-section {
  display: flex;
  flex-direction: column;
  min-height: 320px;
  height: 100%;
  padding: 16px 18px;
  background: #FFFFFF;
  @include panel.overview-panel-border;
}

.overview-ranking-tables-section__header {
  margin-bottom: 10px;
}

.overview-ranking-tables-section__title {
  margin: 0;
  color: #115E59;
  font-size: 18px;
  font-weight: 800;
  line-height: 1.25;
}

.overview-ranking-tables-section__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-content: start;
  min-height: 0;
}

.overview-ranking-tables-section__footer-link {
  display: block;
  margin: auto auto 0;
  padding-top: 8px;
  color: #0F766E;
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  background: transparent;
  border: 0;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.overview-ranking-tables-section__message,
.overview-ranking-tables-section__empty {
  padding: 40px 0;
  color: #64748B;
  text-align: center;
}

.overview-ranking-tables-section__message {
  color: #DC2626;
}

.overview-ranking-tables-section__table-wrap {
  margin-top: 18px;
  overflow-x: auto;
}

.overview-ranking-tables-section__table {
  width: 100%;
  min-width: 620px;
  border-collapse: collapse;

  th,
  td {
    padding: 14px 10px;
    color: #172554;
    font-size: 14px;
    text-align: left;
    border-bottom: 1px solid #E7F5F3;
  }

  th {
    color: #64748B;
    font-weight: 500;
    background: #f8fafc;
  }
}

.overview-ranking-tables-section__video {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.overview-ranking-tables-section__cover,
.overview-ranking-tables-section__cover-empty {
  flex: 0 0 48px;
  width: 48px;
  height: 32px;
  border-radius: 6px;
}

.overview-ranking-tables-section__cover {
  object-fit: cover;
}

.overview-ranking-tables-section__cover-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748B;
  background: #F8FAFC;
}

.overview-ranking-tables-section__video-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
