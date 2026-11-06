<script lang="ts" setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import * as echarts from 'echarts';
import { useI18n } from '@/intl/i18n';
import { useOverviewPlaybackStats } from '@/pages/overview/composables/useOverviewPlaybackStats';
import {
  formatPlaybackDeltaAbsolute,
  formatPlaybackDeltaPercent
} from '@/pages/overview/utils/playback-stats';
import OverviewKpiIcon from '@/pages/overview/components/OverviewKpiIcon.vue';

const { t } = useI18n();
const { today, loading, error, loadToday } = useOverviewPlaybackStats();
const chartRef = ref<HTMLElement>();
let chartInstance: echarts.ECharts | null = null;

const displayValue = computed(() => {
  return (today.value?.todayViews ?? 0).toLocaleString();
});

const deltaClass = computed(() => {
  const value = today.value?.deltaAbsolute ?? 0;
  if (value > 0) return 'overview-kpi-playback-card__delta--up';
  if (value < 0) return 'overview-kpi-playback-card__delta--down';
  return '';
});

const deltaText = computed(() => {
  const deltaAbsolute = today.value?.deltaAbsolute ?? 0;
  const deltaPercent = today.value?.deltaPercent ?? 0;
  return `${formatPlaybackDeltaAbsolute(deltaAbsolute)} / ${formatPlaybackDeltaPercent(
    deltaPercent
  )}`;
});

const updateChart = () => {
  if (!chartInstance) return;
  const data = today.value?.hourlyToday ?? Array.from({ length: 24 }, () => 0);
  chartInstance.setOption({
    grid: {
      left: 0,
      right: 0,
      top: 4,
      bottom: 4
    },
    xAxis: {
      type: 'category',
      show: false,
      data: data.map((_, index) => `${index}`)
    },
    yAxis: {
      type: 'value',
      show: false
    },
    series: [
      {
        type: 'line',
        data,
        smooth: true,
        symbol: 'none',
        lineStyle: {
          width: 2,
          color: '#0F766E'
        },
        areaStyle: {
          color: 'rgba(15, 118, 110, 0.12)'
        }
      }
    ]
  });
};

const initChart = () => {
  if (!chartRef.value || chartInstance) return;
  chartInstance = echarts.init(chartRef.value);
  updateChart();
};

const handleResize = () => {
  chartInstance?.resize();
};

watch(
  () => today.value?.hourlyToday,
  () => updateChart()
);

onMounted(async () => {
  await loadToday().catch(() => undefined);
  await nextTick();
  initChart();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  chartInstance?.dispose();
  chartInstance = null;
  window.removeEventListener('resize', handleResize);
});
</script>

<template>
  <section class="overview-kpi-playback-card" aria-live="polite">
    <div class="overview-kpi-playback-card__header">
      <div class="overview-kpi-playback-card__heading">
        <OverviewKpiIcon variant="playback" />
        <span class="overview-kpi-playback-card__title">
          {{ t('page_overview.today_video_views') }}
        </span>
      </div>
      <span class="overview-kpi-playback-card__scope">
        {{ t('page_overview.all_video_all_terminals') }}
      </span>
    </div>

    <div class="overview-kpi-playback-card__body">
      <div>
        <div class="overview-kpi-playback-card__value">
          <span v-if="loading && !today">{{ t('page_overview.loading') }}</span>
          <span v-else>{{ displayValue }}</span>
        </div>
        <div class="overview-kpi-playback-card__delta" :class="deltaClass">
          {{ t('page_overview.compared_with_yesterday') }} {{ deltaText }}
        </div>
      </div>
      <div ref="chartRef" class="overview-kpi-playback-card__sparkline"></div>
    </div>

    <div v-if="error" class="overview-kpi-playback-card__error">
      {{ t('page_overview.load_failed') }}
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '../styles/panel' as panel;

.overview-kpi-playback-card {
  min-height: 156px;
  padding: 22px 24px;
  background: #FFFFFF;
  @include panel.overview-panel-border;
}

.overview-kpi-playback-card__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.overview-kpi-playback-card__heading {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.overview-kpi-playback-card__title {
  color: #172554;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.35;
}

.overview-kpi-playback-card__scope {
  color: #64748B;
  font-size: 12px;
}

.overview-kpi-playback-card__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 120px;
  gap: 16px;
  align-items: end;
  margin-top: 22px;
}

.overview-kpi-playback-card__value {
  color: #172554;
  font-size: 34px;
  font-weight: 700;
  line-height: 42px;
}

.overview-kpi-playback-card__delta {
  margin-top: 8px;
  color: #64748B;
  font-size: 13px;
  line-height: 20px;
}

.overview-kpi-playback-card__delta--up {
  color: #0F766E;
}

.overview-kpi-playback-card__delta--down {
  color: #DC2626;
}

.overview-kpi-playback-card__sparkline {
  width: 120px;
  height: 52px;
}

.overview-kpi-playback-card__error {
  margin-top: 10px;
  color: #DC2626;
  font-size: 12px;
}
</style>
