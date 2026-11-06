<script lang="ts" setup>
import {
  KPI_ICON_THEME,
  type OverviewKpiIconVariant
} from '@/pages/overview/utils/kpi-theme';

defineProps<{
  variant: OverviewKpiIconVariant;
}>();
</script>

<template>
  <span
    class="overview-kpi-icon"
    :class="`overview-kpi-icon--${KPI_ICON_THEME[variant]}`"
    aria-hidden="true"
  >
    <svg v-if="variant === 'playback'" viewBox="0 0 24 24">
      <rect x="5" y="5" width="14" height="14" rx="3" />
      <path d="m11 9 5 3-5 3z" />
    </svg>
    <svg v-else-if="variant === 'qrcode'" viewBox="0 0 24 24">
      <rect x="4" y="4" width="5" height="5" rx="1" />
      <rect x="15" y="4" width="5" height="5" rx="1" />
      <rect x="4" y="15" width="5" height="5" rx="1" />
      <path d="M15 15h2v2h-2z" />
      <path d="M19 15h1v5h-5v-1" />
    </svg>
    <svg v-else-if="variant === 'conversion'" viewBox="0 0 24 24">
      <path d="M4 6h16l-6 7v5l-4 2v-7z" />
    </svg>
    <svg v-else viewBox="0 0 24 24">
      <path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
      <path d="M3.8 18.5c.7-3 2.6-4.5 5.2-4.5s4.5 1.5 5.2 4.5" />
      <path d="M16 11a2.4 2.4 0 1 0 0-4.8" />
      <path d="M16.2 14c2 .2 3.3 1.5 3.9 3.7" />
    </svg>
  </span>
</template>

<style scoped lang="scss">
.overview-kpi-icon {
  display: grid;
  width: 56px;
  height: 56px;
  grid-row: 1 / span 2;
  place-items: center;
  border-radius: 50%;

  svg {
    width: 30px;
    height: 30px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.8;
  }
}

.overview-kpi-icon--blue {
  color: #0F766E;
  background: #F8FAFC;
}

.overview-kpi-icon--cyan {
  color: #0F766E;
  background: #F8FAFC;
}

.overview-kpi-icon--orange {
  color: #C2410C;
  background: #FFF7ED;
}

.overview-kpi-icon--violet {
  color: #0F766E;
  background: #F8FAFC;
}
</style>
