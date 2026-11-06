<script lang="ts" setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import * as echarts from 'echarts';
import { useI18n } from '@/intl/i18n';
import { useOverviewPlaybackStats } from '@/pages/overview/composables/useOverviewPlaybackStats';
import {
  formatPlaybackPercent,
  isPlaybackCustomRangeValid,
  type OverviewPlaybackPreset
} from '@/pages/overview/utils/playback-stats';

type TrendTab = 'views' | 'completionRate';

const { t } = useI18n();
const { trend, loading, error, loadTrend } = useOverviewPlaybackStats();
const activeTab = ref<TrendTab>('views');
const preset = ref<OverviewPlaybackPreset>('7d');
const startDate = ref('');
const endDate = ref('');
const rangeError = ref(false);
const chartRef = ref<HTMLElement>();
let chartInstance: echarts.ECharts | null = null;

const tabs = computed(() => [
  { key: 'views' as const, label: t('page_overview.views_tab') },
  {
    key: 'completionRate' as const,
    label: t('page_overview.completion_rate_tab')
  }
]);

const seriesData = computed(() => {
  if (!trend.value) return [];
  return activeTab.value === 'views'
    ? trend.value.views
    : trend.value.completionRates;
});

const updateChart = () => {
  if (!chartInstance) return;
  const isRate = activeTab.value === 'completionRate';
  chartInstance.setOption({
    tooltip: {
      trigger: 'axis',
      formatter: (params: unknown) => {
        const [item] = params as Array<{ name: string; value: number }>;
        const value = isRate ? formatPlaybackPercent(item.value) : item.value;
        return `${item.name}<br />${value}`;
      }
    },
    grid: {
      left: 42,
      right: 20,
      top: 28,
      bottom: 36
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: trend.value?.dates ?? []
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        formatter: (value: number) => (isRate ? `${value}%` : `${value}`)
      }
    },
    series: [
      {
        type: 'line',
        data: seriesData.value,
        smooth: true,
        symbolSize: 6,
        lineStyle: {
          width: 3,
          color: '#0F766E'
        },
        itemStyle: {
          color: '#0F766E'
        },
        areaStyle: {
          color: 'rgba(15, 118, 110, 0.1)'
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

const loadPreset = async (nextPreset: OverviewPlaybackPreset) => {
  rangeError.value = false;
  preset.value = nextPreset;
  await loadTrend({ preset: nextPreset }).catch(() => undefined);
  updateChart();
};

const loadCustomRange = async () => {
  const valid = isPlaybackCustomRangeValid(startDate.value, endDate.value);
  rangeError.value = !valid;
  if (!valid) return;
  await loadTrend({
    startDate: startDate.value,
    endDate: endDate.value
  }).catch(() => undefined);
  updateChart();
};

const handleResize = () => {
  chartInstance?.resize();
};

watch([activeTab, trend], () => updateChart());

onMounted(async () => {
  await loadTrend({ preset: '7d' }).catch(() => undefined);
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
  <section class="overview-video-trends-section">
    <div class="overview-video-trends-section__header">
      <h2 class="overview-video-trends-section__title">
        {{ t('page_overview.video_trends') }}
      </h2>
      <div class="overview-video-trends-section__tabs">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          class="overview-video-trends-section__tab"
          :class="{
            'overview-video-trends-section__tab--active': activeTab === tab.key
          }"
          type="button"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>
    </div>

    <div class="overview-video-trends-section__filters">
      <button
        class="overview-video-trends-section__filter"
        :class="{
          'overview-video-trends-section__filter--active': preset === '7d'
        }"
        type="button"
        @click="loadPreset('7d')"
      >
        {{ t('page_overview.last_7_days') }}
      </button>
      <button
        class="overview-video-trends-section__filter"
        :class="{
          'overview-video-trends-section__filter--active': preset === '30d'
        }"
        type="button"
        @click="loadPreset('30d')"
      >
        {{ t('page_overview.last_30_days') }}
      </button>
      <span class="overview-video-trends-section__custom-label">
        {{ t('page_overview.custom_range') }}
      </span>
      <input
        v-model="startDate"
        class="overview-video-trends-section__date"
        type="date"
        @change="loadCustomRange"
      />
      <span class="overview-video-trends-section__date-separator">-</span>
      <input
        v-model="endDate"
        class="overview-video-trends-section__date"
        type="date"
        @change="loadCustomRange"
      />
    </div>

    <div v-if="rangeError" class="overview-video-trends-section__message">
      {{ t('page_overview.custom_range_limit') }}
    </div>
    <div v-else-if="error" class="overview-video-trends-section__message">
      {{ t('page_overview.load_failed') }}
    </div>

    <div class="overview-video-trends-section__chart-wrap">
      <div
        v-if="loading && !trend"
        class="overview-video-trends-section__empty"
      >
        {{ t('page_overview.loading') }}
      </div>
      <div
        v-else-if="!trend || trend.dates.length === 0"
        class="overview-video-trends-section__empty"
      >
        {{ t('page_overview.empty_stats') }}
      </div>
      <div ref="chartRef" class="overview-video-trends-section__chart"></div>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '../styles/panel' as panel;

.overview-video-trends-section {
  padding: 24px 28px;
  background: #FFFFFF;
  @include panel.overview-panel-border;
}

.overview-video-trends-section__header,
.overview-video-trends-section__filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.overview-video-trends-section__header {
  justify-content: space-between;
}

.overview-video-trends-section__title {
  margin: 0;
  color: #172554;
  font-size: 18px;
  font-weight: 600;
}

.overview-video-trends-section__tabs {
  display: flex;
  gap: 8px;
}

.overview-video-trends-section__tab,
.overview-video-trends-section__filter {
  padding: 6px 14px;
  color: #475569;
  font: inherit;
  background: #F8FAFC;
  border: 1px solid transparent;
  border-radius: 999px;
  cursor: pointer;
}

.overview-video-trends-section__tab--active,
.overview-video-trends-section__filter--active {
  color: #0F766E;
  background: #F1F5F9;
  border-color: #E7F5F3;
}

.overview-video-trends-section__filters {
  margin-top: 20px;
}

.overview-video-trends-section__custom-label,
.overview-video-trends-section__date-separator {
  color: #64748B;
  font-size: 13px;
}

.overview-video-trends-section__date {
  height: 32px;
  padding: 0 10px;
  color: #172554;
  border: 1px solid #E7F5F3;
  border-radius: 8px;
}

.overview-video-trends-section__message {
  margin-top: 12px;
  color: #DC2626;
  font-size: 13px;
}

.overview-video-trends-section__chart-wrap {
  position: relative;
  min-height: 320px;
  margin-top: 18px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.overview-video-trends-section__chart {
  width: 100%;
  height: 320px;
}

.overview-video-trends-section__empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748B;
  background: rgb(255 255 255 / 78%);
  z-index: 1;
}
</style>
