<script lang="ts" setup>
import { computed } from 'vue';
import OverviewKpiIcon from '@/pages/overview/components/OverviewKpiIcon.vue';
import {
  KPI_ICON_THEME,
  type OverviewKpiIconVariant
} from '@/pages/overview/utils/kpi-theme';
import { buildSparklinePath } from '@/pages/overview/utils/sparkline';

const props = withDefaults(
  defineProps<{
    icon: OverviewKpiIconVariant;
    title: string;
    scope: string;
    value: string;
    compareLabel: string;
    deltaAbsolute: string;
    deltaPercent: string;
    deltaTrend?: 'up' | 'down' | 'flat';
    sparkline?: number[];
    loading?: boolean;
  }>(),
  {
    deltaTrend: 'flat',
    sparkline: () => [],
    loading: false
  }
);

const theme = computed(() => KPI_ICON_THEME[props.icon]);

const sparklinePath = computed(() => {
  const data =
    props.sparkline.length > 0
      ? props.sparkline
      : Array.from({ length: 24 }, () => 0);
  return buildSparklinePath(data);
});

const trendArrow = computed(() => {
  if (props.deltaTrend === 'up') return '↑';
  if (props.deltaTrend === 'down') return '↓';
  return '';
});
</script>

<template>
  <article class="overview-kpi-card" :class="`overview-kpi-card--${theme}`">
    <OverviewKpiIcon :variant="icon" />
    <div class="overview-kpi-card__copy">
      <span class="overview-kpi-card__title">{{ title }}</span>
      <small class="overview-kpi-card__scope">{{ scope }}</small>
      <strong class="overview-kpi-card__value">
        <span v-if="loading">—</span>
        <span v-else>{{ value }}</span>
      </strong>
      <p class="overview-kpi-card__delta">
        {{ compareLabel }} {{ deltaAbsolute }}
        <i
          v-if="deltaTrend !== 'flat'"
          class="overview-kpi-card__delta-trend"
          :class="`overview-kpi-card__delta-trend--${deltaTrend}`"
        >
          {{ trendArrow }} {{ deltaPercent }}
        </i>
      </p>
    </div>
    <svg
      class="overview-kpi-card__sparkline"
      :class="`overview-kpi-card__sparkline--${theme}`"
      viewBox="0 0 100 42"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path :d="sparklinePath" />
    </svg>
  </article>
</template>

<style scoped lang="scss">
@use '../styles/panel' as panel;

.overview-kpi-card {
  position: relative;
  display: grid;
  grid-template-columns: 58px minmax(0, 1fr);
  grid-template-rows: auto 50px;
  gap: 2px 16px;
  min-width: 0;
  min-height: 164px;
  padding: 20px 18px 14px;
  overflow: hidden;
  background: #FFFFFF;
  @include panel.overview-panel-border;
}

.overview-kpi-card__copy {
  min-width: 0;
}

.overview-kpi-card__title {
  color: #172554;
  font-size: 14px;
  font-weight: 650;
  line-height: 1.35;
}

.overview-kpi-card__scope {
  display: block;
  margin-top: 4px;
  color: #64748B;
  font-size: 12px;
  line-height: 1.2;
}

.overview-kpi-card__value {
  display: block;
  margin: 6px 0 8px;
  color: #172554;
  font-size: 30px;
  font-weight: 800;
  line-height: 1;
}

.overview-kpi-card__delta {
  margin: 0;
  color: #64748B;
  font-size: 12px;
  line-height: 1.4;
}

.overview-kpi-card__delta-trend {
  margin-left: 8px;
  font-style: normal;
  font-weight: 500;
}

.overview-kpi-card__delta-trend--up {
  color: #0F766E;
}

.overview-kpi-card__delta-trend--down {
  color: #DC2626;
}

.overview-kpi-card__sparkline {
  position: absolute;
  right: 18px;
  bottom: 16px;
  width: 170px;
  height: 42px;
  pointer-events: none;

  path {
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 2.2;
  }
}

.overview-kpi-card__sparkline--blue path {
  stroke: #0F766E;
}

.overview-kpi-card__sparkline--cyan path {
  stroke: #0F766E;
}

.overview-kpi-card__sparkline--orange path {
  stroke: #C2410C;
}

.overview-kpi-card__sparkline--violet path {
  stroke: #0F766E;
}
</style>
