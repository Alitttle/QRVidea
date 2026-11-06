<script lang="ts" setup>
import { computed, onMounted } from 'vue';
import router from '@/router';
import { useI18n } from '@/intl/i18n';
import { useOverviewWatchStats } from '@/pages/overview/composables/useOverviewWatchStats';
import type {
  OverviewWatchFunnelStep,
  OverviewWatchStatsData
} from '@/apis/overview-watch';
import OverviewKpiIcon, {
  type OverviewKpiIconVariant
} from '@/pages/overview/components/OverviewKpiIcon.vue';
import {
  buildConversionDetailViewModels,
  formatKpiDelta,
  formatPercent,
  getFunnelLayerWidthPercent,
  normalizeFunnelSteps
} from '@/pages/overview/utils/watch-stats';

const CUSTOM_PAGE_LIST_ROUTE = '/secure/custom-page';

const FUNNEL_COLORS = ['#0F766E', '#0F766E', '#0F766E', '#C2410C', '#0F766E'];

type WatchSectionMode = 'all' | 'kpis' | 'insights' | 'tables';

const props = withDefaults(
  defineProps<{
    mode?: WatchSectionMode;
    data?: OverviewWatchStatsData | null;
    loading?: boolean;
    error?: Error | null;
  }>(),
  {
    mode: 'all',
    data: null,
    loading: undefined,
    error: null
  }
);

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const { t } = useI18n();
const {
  data: internalData,
  loading: internalLoading,
  error: internalError,
  load: internalLoad
} = useOverviewWatchStats({ preset: '7d' });
const isExternal = computed(() => props.data !== null);
const resolvedData = computed(() => props.data ?? internalData.value);
const resolvedLoading = computed(() =>
  props.loading === undefined ? internalLoading.value : props.loading
);
const resolvedError = computed(() => props.error ?? internalError.value);

const shouldShowHeader = computed(() => props.mode === 'all');
const shouldShowKpis = computed(() => ['all', 'kpis'].includes(props.mode));
const shouldShowInsights = computed(() =>
  ['all', 'insights'].includes(props.mode)
);
const shouldShowTables = computed(() => ['all', 'tables'].includes(props.mode));

const kpiCards = computed(() => [
  {
    key: 'qrcode',
    icon: 'qrcode' as OverviewKpiIconVariant,
    title: t('page_overview.watch_qrcode_today'),
    scope: t('page_overview.watch_qrcode_scope'),
    main: `${resolvedData.value.today.qrcodeVisit.pv}`,
    sub: `PV / UV ${resolvedData.value.today.qrcodeVisit.uv}`,
    delta: formatKpiDelta(resolvedData.value.today.qrcodeVisit)
  },
  {
    key: 'conversion',
    icon: 'conversion' as OverviewKpiIconVariant,
    title: t('page_overview.watch_conversion_today'),
    scope: t('page_overview.watch_conversion_scope'),
    main: formatPercent(resolvedData.value.today.customPageConversion.pvRate),
    sub: `UV ${formatPercent(
      resolvedData.value.today.customPageConversion.uvRate
    )}`,
    delta: formatKpiDelta(resolvedData.value.today.customPageConversion)
  },
  {
    key: 'subscribe',
    icon: 'subscribe' as OverviewKpiIconVariant,
    title: t('page_overview.watch_subscribe_today'),
    scope: t('page_overview.watch_subscribe_scope'),
    main: `${resolvedData.value.today.columnSubscribe.pv}`,
    sub: `PV / UV ${resolvedData.value.today.columnSubscribe.uv}`,
    delta: formatKpiDelta(resolvedData.value.today.columnSubscribe)
  }
]);

const funnelSteps = computed(() =>
  normalizeFunnelSteps(resolvedData.value?.funnel?.steps ?? [])
);

const getFunnelLayerStyle = (step: OverviewWatchFunnelStep, index: number) => ({
  width: `${getFunnelLayerWidthPercent(funnelSteps.value, index)}%`,
  backgroundColor: FUNNEL_COLORS[index % FUNNEL_COLORS.length]
});
const conversionRows = computed(() =>
  buildConversionDetailViewModels(resolvedData.value.conversionDetails)
);

const goCustomPageList = () => {
  router.push(CUSTOM_PAGE_LIST_ROUTE);
};

const goCustomPageDetail = (resourceId: string) => {
  router.push(`${CUSTOM_PAGE_LIST_ROUTE}/edit/${resourceId}`);
};

const refresh = () => {
  if (isExternal.value) {
    emit('refresh');
    return;
  }

  internalLoad();
};

onMounted(async () => {
  if (!isExternal.value) {
    await internalLoad();
  }
});
</script>

<template>
  <section
    class="overview-watch"
    :class="`overview-watch--${mode}`"
    aria-labelledby="overview-watch-title"
  >
    <div v-if="shouldShowHeader" class="overview-watch__header">
      <div>
        <h2 id="overview-watch-title" class="overview-watch__title">
          {{ t('page_overview.watch_section_title') }}
        </h2>
        <p class="overview-watch__desc">
          {{ t('page_overview.watch_section_desc') }}
        </p>
      </div>
      <button class="overview-watch__refresh" type="button" @click="refresh">
        {{ t('page_overview.refresh') }}
      </button>
    </div>

    <div v-if="resolvedError" class="overview-watch__state">
      {{ t('page_overview.watch_load_failed') }}
    </div>
    <div v-else-if="resolvedLoading" class="overview-watch__state">
      {{ t('page_overview.loading') }}
    </div>
    <template v-else>
      <div v-if="shouldShowKpis" class="overview-watch__kpis">
        <article
          v-for="card in kpiCards"
          :key="card.key"
          class="overview-watch__kpi"
        >
          <div class="overview-watch__kpi-head">
            <div class="overview-watch__kpi-heading">
              <OverviewKpiIcon :variant="card.icon" />
              <div class="overview-watch__kpi-title">{{ card.title }}</div>
            </div>
            <span class="overview-watch__kpi-scope">{{ card.scope }}</span>
          </div>
          <div class="overview-watch__kpi-main">{{ card.main }}</div>
          <div class="overview-watch__kpi-sub">{{ card.sub }}</div>
          <div class="overview-watch__kpi-delta">
            {{ t('page_overview.watch_vs_yesterday') }} {{ card.delta }}
          </div>
        </article>
      </div>

      <div v-if="shouldShowInsights" class="overview-watch__grid">
        <article class="overview-watch__panel">
          <div class="overview-watch__panel-head">
            <h3>{{ t('page_overview.watch_funnel_title') }}</h3>
            <span>
              {{ t('page_overview.watch_overall_rate') }}
              {{ formatPercent(resolvedData.funnel.overallUvRate) }}
            </span>
          </div>
          <div class="overview-watch__funnel">
            <p v-if="!funnelSteps.length" class="overview-watch__funnel-empty">
              {{ t('page_overview.empty_stats') }}
            </p>
            <div v-else class="overview-funnel-viz" role="list">
              <div
                v-for="(step, index) in funnelSteps"
                :key="step.eventType"
                class="overview-funnel-viz__row"
                role="listitem"
              >
                <span class="overview-funnel-viz__label">{{ step.label }}</span>
                <div class="overview-funnel-viz__center">
                  <div
                    class="overview-funnel-viz__block"
                    :style="getFunnelLayerStyle(step, index)"
                    :title="`PV ${step.pv} / UV ${step.uv}`"
                  >
                    <span class="overview-funnel-viz__uv">{{ step.uv }}</span>
                  </div>
                </div>
                <span class="overview-funnel-viz__rate">
                  <template v-if="index === 0">
                    {{ formatPercent(step.percent) }}
                  </template>
                  <template v-else>
                    ↓ {{ formatPercent(step.percent) }}
                  </template>
                </span>
              </div>
            </div>
          </div>
        </article>
      </div>

      <div v-if="shouldShowTables" class="overview-watch__tables">
        <article class="overview-rich-panel">
          <header class="overview-rich-panel__head">
            <h2>
              {{ t('page_overview.watch_conversion_detail') }}
              <span>
                {{ t('page_overview.watch_conversion_detail_period') }}
              </span>
            </h2>
          </header>

          <div class="overview-rich-table">
            <div class="overview-rich-table__head overview-table-head">
              <span>{{ t('page_overview.watch_page_name') }}</span>
              <span>{{ t('page_overview.watch_visit_count') }}</span>
              <span>{{ t('page_overview.watch_submit_count') }}</span>
              <span>{{ t('page_overview.watch_rate') }}</span>
              <span>{{ t('page_overview.watch_status') }}</span>
              <span>{{ t('page_overview.watch_action') }}</span>
            </div>

            <p v-if="!conversionRows.length" class="overview-rich-table__empty">
              {{ t('page_overview.empty_stats') }}
            </p>

            <button
              v-for="row in conversionRows"
              :key="row.resourceId"
              type="button"
              class="overview-rich-table__row"
              @click="goCustomPageDetail(row.resourceId)"
            >
              <strong>{{ row.title }}</strong>
              <em>{{ row.visitCountText }}</em>
              <em>{{ row.submitCountText }}</em>
              <em>{{ row.rateText }}</em>
              <b :class="row.statusClass">{{ t(row.statusLabelKey) }}</b>
              <span>{{ t('page_overview.watch_view_detail') }} &gt;</span>
            </button>
          </div>

          <button
            class="overview-rich-panel__footer-link"
            type="button"
            @click="goCustomPageList"
          >
            {{ t('page_overview.watch_view_all_pages_link') }}
          </button>
        </article>
      </div>
    </template>
  </section>
</template>

<style lang="scss" scoped>
@use '../styles/panel' as panel;

.overview-watch {
  padding: 24px 28px;
  background: #FFFFFF;
  @include panel.overview-panel-border;
}

.overview-watch--kpis {
  padding: 0;
  background: transparent;
  border: none;
  border-radius: 0;
  box-shadow: none;
}

.overview-watch--insights,
.overview-watch--tables {
  height: 100%;
}

.overview-watch--insights {
  padding: 16px 18px;
  @include panel.overview-panel-border;
}

.overview-watch--insights .overview-watch__grid {
  margin-top: 0;
  grid-template-columns: 1fr;
}

.overview-watch--insights .overview-watch__panel {
  height: 100%;
  padding: 0;
  background: #FFFFFF;
  border: none;
}

.overview-watch__header,
.overview-watch__panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.overview-watch__title,
.overview-watch__panel-head h3 {
  margin: 0;
  color: #172554;
  font-size: 18px;
  font-weight: 600;
}

.overview-watch__desc {
  margin: 6px 0 0;
  color: #64748B;
  font-size: 13px;
}

.overview-watch__refresh {
  padding: 6px 14px;
  color: #0F766E;
  background: #F8FAFC;
  border: 1px solid #E7F5F3;
  border-radius: 999px;
  cursor: pointer;
}

.overview-watch__state {
  padding: 32px;
  color: #64748B;
  text-align: center;
}

.overview-watch__kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-top: 20px;
}

.overview-watch--kpis .overview-watch__kpis {
  height: 100%;
  margin-top: 0;
}

.overview-watch__kpi,
.overview-watch__panel {
  min-width: 0;
  padding: 18px;
  background: #F8FAFC;
  border: 1px solid #E7F5F3;
  border-radius: 12px;
}

.overview-watch--kpis .overview-watch__kpi {
  min-height: 156px;
  background: #FFFFFF;
  box-shadow: 0 8px 24px rgb(23 37 84 / 6%);
}

.overview-watch__kpi-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.overview-watch__kpi-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.overview-watch__kpi-title {
  margin: 0;
  color: #172554;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.35;
}

.overview-watch__kpi-scope {
  flex-shrink: 0;
  color: #64748B;
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
}

.overview-watch__kpi-sub,
.overview-watch__kpi-delta,
.overview-watch__panel-head span,
.overview-watch__panel-head a {
  color: #64748B;
  font-size: 13px;
}

.overview-watch__kpi-main {
  margin-top: 14px;
  color: #172554;
  font-size: 30px;
  font-weight: 700;
  line-height: 38px;
}

.overview-watch__kpi-sub {
  margin-top: 6px;
}

.overview-watch__kpi-delta {
  margin-top: 12px;
  color: #0F766E;
}

.overview-watch__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 16px;
}

.overview-watch__tables {
  margin-top: 16px;
}

.overview-watch--tables {
  padding: 0;
  background: transparent;
  border: none;
  border-radius: 0;
  box-shadow: none;
}

.overview-watch--tables .overview-watch__tables {
  margin-top: 0;
  height: 100%;
}

.overview-rich-panel {
  display: flex;
  flex-direction: column;
  min-height: 320px;
  height: 100%;
  padding: 16px 18px;
  background: #FFFFFF;
  @include panel.overview-panel-border;
}

.overview-rich-panel__head {
  margin-bottom: 10px;
}

.overview-rich-panel__head h2 {
  margin: 0;
  color: #115E59;
  font-size: 18px;
  font-weight: 800;
  line-height: 1.25;
}

.overview-rich-panel__head h2 span {
  color: #64748B;
  font-size: 13px;
  font-weight: 500;
}

.overview-rich-table {
  display: grid;
  flex: 1;
  align-content: start;
  overflow: hidden;
  border-top: 1px solid #E7F5F3;
}

.overview-rich-table__head,
.overview-rich-table__row {
  display: grid;
  grid-template-columns: minmax(110px, 1fr) 70px 70px 70px 54px 70px;
  align-items: center;
  gap: 8px;
}

.overview-table-head {
  min-height: 0;
  padding: 6px 0;
  color: #475569;
  background: transparent;
  font-size: 12px;
  line-height: 20px;
}

.overview-rich-table__head span:nth-child(n + 2):nth-child(-n + 4),
.overview-rich-table__row em:nth-child(n + 2):nth-child(-n + 4) {
  text-align: right;
}

.overview-rich-table__head span:nth-child(5),
.overview-rich-table__row b {
  justify-self: center;
  text-align: center;
}

.overview-rich-table__row {
  min-height: 0;
  height: auto;
  padding: 6px 0;
  color: inherit;
  font: inherit;
  line-height: 20px;
  text-align: left;
  background: #FFFFFF;
  border: 0;
  border-top: 1px solid #E7F5F3;
  cursor: pointer;
  outline: 0;

  &:hover {
    background: #F1F5F9;
  }
}

.overview-rich-table em {
  color: #115E59;
  font-size: 13px;
  font-style: normal;
  line-height: 20px;
}

.overview-rich-table strong {
  min-width: 0;
  overflow: hidden;
  color: #172554;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.overview-rich-table b {
  display: inline-grid;
  width: max-content;
  max-width: 100%;
  height: 20px;
  padding: 0 5px;
  place-items: center;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
}

.overview-rich-table .is-ok {
  color: #0F766E;
  background: #F8FAFC;
}

.overview-rich-table .is-good {
  color: #0F766E;
  background: #F8FAFC;
}

.overview-rich-table .is-warn {
  color: #C2410C;
  background: #FFF7ED;
}

.overview-rich-table .is-bad {
  color: #DC2626;
  background: #F8FAFC;
}

.overview-rich-table span:last-child {
  color: #64748B;
  font-size: 12px;
  line-height: 20px;
}

.overview-rich-table__empty {
  margin: 0;
  padding: 20px 0;
  color: #64748B;
  font-size: 13px;
  line-height: 20px;
  text-align: center;
  border-top: 1px solid #E7F5F3;
}

.overview-rich-panel__footer-link {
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

.overview-watch__trend,
.overview-watch__funnel,
.overview-watch__table-scroll {
  margin-top: 16px;
}

.overview-watch__funnel,
.overview-watch__table-scroll {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.overview-watch__table {
  min-width: 520px;
}

.overview-watch__trend-row,
.overview-watch__table-row {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 12px;
  padding: 10px 0;
  color: #172554;
  font-size: 13px;
  border-bottom: 1px solid #E7F5F3;
}

.overview-watch__table-row {
  grid-template-columns: 1.4fr 0.8fr 0.8fr 1fr;
}

.overview-watch__table-row--head {
  color: #64748B;
  font-weight: 600;
}

.overview-watch__funnel-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 280px;
  margin: 0;
  color: #64748B;
  font-size: 13px;
}

.overview-funnel-viz {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 300px;
  min-height: 280px;
  padding: 4px 0 8px;
}

.overview-funnel-viz__row {
  display: grid;
  grid-template-columns: minmax(72px, 88px) 1fr minmax(64px, 76px);
  align-items: center;
  gap: 10px;
  min-height: 58px;
}

.overview-funnel-viz__label {
  color: #172554;
  font-size: 13px;
  line-height: 1.4;
  text-align: right;
}

.overview-funnel-viz__center {
  display: flex;
  justify-content: center;
  min-width: 0;
}

.overview-funnel-viz__block {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 72px;
  height: 50px;
  color: #FFFFFF;
  font-size: 15px;
  font-weight: 600;
  border-radius: 4px;
  box-shadow: 0 4px 12px rgb(15 118 110 / 16%);
  clip-path: polygon(4% 0, 96% 0, 88% 100%, 12% 100%);
  transition: width 0.35s ease;
}

.overview-funnel-viz__uv {
  pointer-events: none;
}

.overview-funnel-viz__rate {
  color: #64748B;
  font-size: 12px;
  line-height: 1.3;
  white-space: nowrap;
}

@media (width <= 1200px) {
  .overview-watch__kpis,
  .overview-watch__grid,
  .overview-watch__tables {
    grid-template-columns: 1fr;
  }
}

@media (width <= 640px) {
  .overview-rich-table__head,
  .overview-rich-table__row {
    grid-template-columns: minmax(96px, 1fr) 56px 56px 56px 48px 64px;
    gap: 6px;
  }

  .overview-funnel-viz__row {
    grid-template-columns: minmax(52px, 68px) minmax(100px, 1fr) minmax(
        48px,
        60px
      );
    gap: 6px;
  }

  .overview-funnel-viz__label {
    font-size: 12px;
  }

  .overview-funnel-viz__block {
    min-width: 56px;
    height: 44px;
    font-size: 13px;
  }

  .overview-funnel-viz__rate {
    font-size: 11px;
  }
}
</style>
