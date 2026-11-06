<script lang="ts" setup>
import { computed, onMounted } from 'vue';
import { useI18n } from '@/intl/i18n';
import type { OverviewWatchStatsData } from '@/apis/overview-watch';
import OverviewKpiCard from '@/pages/overview/components/OverviewKpiCard.vue';
import { useOverviewPlaybackStats } from '@/pages/overview/composables/useOverviewPlaybackStats';
import {
  formatPlaybackDeltaAbsolute,
  formatPlaybackDeltaPercent
} from '@/pages/overview/utils/playback-stats';
import {
  emptyWatchStats,
  formatPercent,
  formatSignedNumber,
  formatWatchKpiDeltaShort
} from '@/pages/overview/utils/watch-stats';

const props = withDefaults(
  defineProps<{
    watchData?: OverviewWatchStatsData | null;
    watchLoading?: boolean;
  }>(),
  {
    watchData: null,
    watchLoading: false
  }
);

const { t } = useI18n();
const {
  today,
  loading: playbackLoading,
  loadToday
} = useOverviewPlaybackStats();

const watchStats = computed(() => props.watchData ?? emptyWatchStats());
const compareLabel = computed(() => t('page_overview.kpi_vs_yesterday_period'));

const playbackCard = computed(() => {
  const deltaAbsolute = today.value?.deltaAbsolute ?? 0;
  const deltaPercent = today.value?.deltaPercent ?? 0;
  return {
    icon: 'playback' as const,
    title: t('page_overview.today_video_views'),
    scope: t('page_overview.all_video_all_terminals'),
    value: (today.value?.todayViews ?? 0).toLocaleString(),
    deltaAbsolute: formatPlaybackDeltaAbsolute(deltaAbsolute),
    deltaPercent: formatPlaybackDeltaPercent(Math.abs(deltaPercent)),
    deltaTrend:
      deltaAbsolute > 0
        ? ('up' as const)
        : deltaAbsolute < 0
          ? ('down' as const)
          : ('flat' as const),
    sparkline: today.value?.hourlyToday ?? [],
    loading: playbackLoading.value
  };
});

const qrcodeCard = computed(() => {
  const kpi = watchStats.value.today.qrcodeVisit;
  const delta = formatWatchKpiDeltaShort(kpi);
  return {
    icon: 'qrcode' as const,
    title: t('page_overview.watch_qrcode_today'),
    scope: t('page_overview.watch_qrcode_scope'),
    value: kpi.pv.toLocaleString(),
    deltaAbsolute: delta.absolute,
    deltaPercent: delta.percent,
    deltaTrend: delta.trend,
    sparkline: watchStats.value.qrcodeHourlyToday ?? [],
    loading: props.watchLoading
  };
});

const conversionCard = computed(() => {
  const kpi = watchStats.value.today.customPageConversion;
  const delta = formatWatchKpiDeltaShort(kpi);
  const rateDelta = Number(kpi.pvDeltaPercent.toFixed(2));
  return {
    icon: 'conversion' as const,
    title: t('page_overview.watch_conversion_today'),
    scope: t('page_overview.watch_conversion_scope'),
    value: formatPercent(kpi.pvRate),
    deltaAbsolute: `${formatSignedNumber(rateDelta)}%`,
    deltaPercent: delta.percent,
    deltaTrend:
      rateDelta > 0
        ? ('up' as const)
        : rateDelta < 0
          ? ('down' as const)
          : ('flat' as const),
    sparkline: watchStats.value.conversionHourlyToday ?? [],
    loading: props.watchLoading
  };
});

const subscribeCard = computed(() => {
  const kpi = watchStats.value.today.columnSubscribe;
  const delta = formatWatchKpiDeltaShort(kpi);
  return {
    icon: 'subscribe' as const,
    title: t('page_overview.watch_subscribe_today'),
    scope: t('page_overview.watch_subscribe_scope'),
    value: kpi.pv.toLocaleString(),
    deltaAbsolute: delta.absolute,
    deltaPercent: delta.percent,
    deltaTrend: delta.trend,
    sparkline: watchStats.value.subscribeHourlyToday ?? [],
    loading: props.watchLoading
  };
});

const cards = computed(() => [
  playbackCard.value,
  qrcodeCard.value,
  conversionCard.value,
  subscribeCard.value
]);

onMounted(() => {
  loadToday().catch(() => undefined);
});
</script>

<template>
  <div class="overview-kpi-row-grid">
    <OverviewKpiCard
      v-for="card in cards"
      :key="card.icon"
      v-bind="card"
      :compare-label="compareLabel"
    />
  </div>
</template>

<style scoped lang="scss">
.overview-kpi-row-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  width: 100%;
  min-width: 0;
  margin-bottom: 14px;
}

@media (width <= 1280px) {
  .overview-kpi-row-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (width <= 640px) {
  .overview-kpi-row-grid {
    grid-template-columns: 1fr;
  }
}
</style>
