<script lang="ts" setup>
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import router from '@/router';
import { useI18n } from '@/intl/i18n';
import { Language, useSystemSettingStore } from '@/store/system-setting';
import type { MainInfoData, UserInfo } from '@/types/user';
import {
  buildResourceCapacityViewModel,
  type ResourceCapacityViewModel
} from '@/pages/overview/utils/resource-capacity';
import {
  formatOverviewServiceDate,
  resolveOverviewRemainingDays
} from '@/pages/overview/utils/user-service-panel';
import { normalizePlanDisplayName } from '@/pages/overview/utils/legacy-plan-display';
import { translatePackageDisplayName } from '@/utils/package-name-i18n';

const ACCOUNT_INFO_ROUTE = '/secure/account-info';
const CHANGE_PASSWORD_ROUTE = '/secure/change-password';
const UPGRADE_ROUTE = '/solutions/plans';

type SpaceUsage = MainInfoData['spaceUsage'];
type FlowUsage = MainInfoData['flowUsage'];

interface CapacityRow {
  key: 'space' | 'flow';
  label: string;
  data: ResourceCapacityViewModel | null;
}

const props = withDefaults(
  defineProps<{
    spaceUsage?: SpaceUsage | null;
    flowUsage?: FlowUsage | null;
    loading?: boolean;
    userInfo?: UserInfo | null;
    mainInfoData?: MainInfoData | null;
    billingEnabled?: boolean;
  }>(),
  {
    spaceUsage: null,
    flowUsage: null,
    loading: false,
    userInfo: null,
    mainInfoData: null,
    billingEnabled: true
  }
);

const { t } = useI18n();
const systemSettingStore = useSystemSettingStore();
const { language } = storeToRefs(systemSettingStore);

const capacityRows = computed<CapacityRow[]>(() => [
  {
    key: 'space',
    label: t('page_overview.storage_space'),
    data: props.spaceUsage
      ? buildResourceCapacityViewModel(props.spaceUsage)
      : null
  },
  {
    key: 'flow',
    label: t('page_overview.flow_usage'),
    data: props.flowUsage
      ? buildResourceCapacityViewModel(props.flowUsage)
      : null
  }
]);

const loginAccountText = computed(() => {
  const email = props.userInfo?.email || t('page_overview.unknown');
  const isChild =
    props.userInfo?.isChild === true ||
    props.userInfo?.isChild === 'Y' ||
    props.userInfo?.isChild === 'y';
  if (isChild) {
    return `${email} ${t('page_overview.login_account_child_suffix')}`;
  }
  return email;
});

const userNameText = computed(
  () => props.userInfo?.name || t('page_overview.unknown')
);

const videoTotalText = computed(() =>
  String(props.mainInfoData?.totalVideos ?? 0)
);

const registeredAtText = computed(
  () =>
    formatOverviewServiceDate(
      props.userInfo?.createdTime,
      language.value as Language
    ) ?? t('page_overview.unknown')
);

const packageNameText = computed(() => {
  const packageType = props.mainInfoData?.packageType;
  const safeName = normalizePlanDisplayName(packageType?.name, '');
  const numericId = Number(packageType?.id);
  const translated = translatePackageDisplayName(
    t,
    safeName,
    Number.isFinite(numericId) ? numericId : null
  );
  if (translated) return translated;
  return props.billingEnabled
    ? t('page_overview.unknown_package')
    : t('home_page.readiness_buyout_plan');
});

const serviceExpirationText = computed(() => {
  return (
    formatOverviewServiceDate(
      props.mainInfoData?.serviceExpiration,
      language.value as Language
    ) ?? t('page_overview.unknown')
  );
});

const remainingDaysView = computed(() =>
  resolveOverviewRemainingDays(props.mainInfoData?.remainingDays)
);

const remainingDaysText = computed(() => {
  if (remainingDaysView.value.kind === 'available') {
    return t(remainingDaysView.value.labelKey, {
      days: remainingDaysView.value.days ?? 0
    });
  }

  return t(remainingDaysView.value.labelKey);
});

const showRemainingDays = computed(
  () => props.mainInfoData?.remainingDays !== undefined
);

const pendingPackageText = computed(() => {
  const pending = props.mainInfoData?.pendingPackage;
  if (!pending?.startDate || !pending?.endDate) {
    return '';
  }
  const start = formatOverviewServiceDate(
    pending.startDate,
    language.value as Language
  );
  const end = formatOverviewServiceDate(
    pending.endDate,
    language.value as Language
  );
  if (!start || !end) {
    return `${normalizePlanDisplayName(
      pending.packageName,
      t('page_overview.unknown_package')
    )}（${pending.startDate} ~ ${pending.endDate}）`;
  }
  return `${normalizePlanDisplayName(
    pending.packageName,
    t('page_overview.unknown_package')
  )}（${start} ~ ${end}）`;
});

const showPendingPackage = computed(
  () => props.billingEnabled && Boolean(pendingPackageText.value)
);

const goAccountInfo = () => {
  router.push(ACCOUNT_INFO_ROUTE);
};

const goChangePassword = () => {
  router.push(CHANGE_PASSWORD_ROUTE);
};

const goUpgrade = () => {
  router.push(UPGRADE_ROUTE);
};
</script>

<template>
  <section
    class="overview-account-panel"
    aria-labelledby="overview-account-panel-title"
  >
    <header class="overview-panel-head">
      <h2 id="overview-account-panel-title">
        {{ t('page_overview.resource_capacity') }}
      </h2>
    </header>

    <div class="overview-quota">
      <div v-if="loading" class="overview-account-panel__loading">
        {{ t('page_overview.loading') }}
      </div>

      <template v-else>
        <div
          v-for="row in capacityRows"
          :key="row.key"
          class="overview-quota__metric"
        >
          <span>{{ row.label }}</span>
          <strong v-if="row.data">{{ row.data.percentText }}</strong>
          <strong v-else>--</strong>

          <i
            v-if="row.data"
            role="progressbar"
            :aria-label="row.label"
            :aria-valuenow="row.data.percent"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <em :style="{ width: row.data.progressWidth }"></em>
          </i>
          <i v-else aria-hidden="true"><em style="width: 0"></em></i>

          <small
            v-if="row.data"
            class="overview-quota__metric-detail"
            :class="{
              'overview-quota__metric-detail--flow': row.key === 'flow'
            }"
          >
            <template v-if="row.key === 'flow' && flowUsage">
              <span class="overview-quota__metric-detail-line">
                {{
                  t('page_overview.capacity_usage_value', {
                    used: row.data.usedFormat,
                    total: row.data.totalFormat
                  })
                }}
              </span>
              <span class="overview-quota__metric-detail-line">
                {{
                  t('chart_usage.flow_plan', {
                    value: flowUsage.periodAvailableFormat
                  })
                }}
              </span>
              <span class="overview-quota__metric-detail-line">
                {{
                  t('chart_usage.flow_temp', {
                    value: flowUsage.tempAvailableFormat
                  })
                }}
              </span>
              <span class="overview-quota__metric-detail-line">
                {{
                  t('chart_usage.flow_pack', {
                    value: flowUsage.permanentAvailableFormat
                  })
                }}
              </span>
            </template>
            <template v-else>
              {{
                t('page_overview.capacity_usage_value', {
                  used: row.data.usedFormat,
                  total: row.data.totalFormat
                })
              }}
            </template>
          </small>
          <small v-else>{{ t('page_overview.no_capacity_data') }}</small>
        </div>
      </template>

      <div class="overview-quota__user-section">
        <h3 class="overview-quota__user-title">
          {{ t('page_overview.user_info') }}
        </h3>

        <dl>
          <dt>{{ t('page_overview.login_account') }}</dt>
          <dd>{{ loginAccountText }}</dd>

          <dt>{{ t('page_overview.user_name') }}</dt>
          <dd class="overview-quota__value-inline">
            {{ userNameText }}
          </dd>

          <dt>{{ t('page_overview.video_total') }}</dt>
          <dd>{{ videoTotalText }}</dd>

          <dt>{{ t('page_overview.registered_at') }}</dt>
          <dd>{{ registeredAtText }}</dd>

          <dt>{{ t('page_overview.service_package') }}</dt>
          <dd class="overview-quota__value-inline">
            {{ packageNameText }}
            <button
              v-if="billingEnabled"
              class="overview-quota__upgrade-link"
              type="button"
              @click="goUpgrade"
            >
              {{ t('page_overview.upgrade_plan_link') }}
            </button>
          </dd>

          <dt>{{ t('page_overview.service_period') }}</dt>
          <dd class="overview-quota__value-inline">
            {{ serviceExpirationText }}
            <span
              v-if="showRemainingDays"
              class="overview-quota__remaining"
              :class="`overview-quota__remaining--${remainingDaysView.kind}`"
            >
              {{ remainingDaysText }}
            </span>
          </dd>

          <template v-if="showPendingPackage">
            <dt>{{ t('page_overview.pending_package') }}</dt>
            <dd>{{ pendingPackageText }}</dd>
          </template>
        </dl>
      </div>

      <div class="overview-account-actions">
        <button
          class="overview-account-actions__btn overview-account-actions__btn--primary"
          type="button"
          @click="goAccountInfo"
        >
          {{ t('page_overview.account_info_action') }}
        </button>
        <button
          class="overview-account-actions__btn"
          type="button"
          @click="goChangePassword"
        >
          {{ t('page_overview.change_password_action') }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '../styles/panel' as panel;

.overview-account-panel {
  min-width: 0;
  min-height: 320px;
  padding: 16px 18px;
  background: #FFFFFF;
  @include panel.overview-panel-border;
}

.overview-panel-head {
  margin-bottom: 16px;
}

.overview-panel-head h2 {
  margin: 0;
  color: #115E59;
  font-size: 16px;
  font-weight: 800;
  line-height: 1.25;
}

.overview-quota {
  display: grid;
  gap: 18px;
}

.overview-quota__metric {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 8px 12px;
}

.overview-quota__metric > span {
  color: #172554;
  font-size: 14px;
  line-height: 20px;
}

.overview-quota__metric > strong {
  color: #115E59;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
}

.overview-quota__metric > i {
  display: block;
  grid-column: 1 / span 2;
  height: 8px;
  overflow: hidden;
  margin: 0;
  font-style: normal;
  background: #F8FAFC;
  border-radius: 999px;
}

.overview-quota__metric > i em {
  display: block;
  height: 100%;
  background: #0F766E;
  border-radius: inherit;
  transition: width 0.2s ease;
}

.overview-quota__metric > small {
  grid-column: 1 / span 2;
  color: #64748b;
  font-size: 12px;
  line-height: 18px;
}

.overview-quota__metric-detail--flow {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.overview-quota__metric-detail-line {
  display: block;
}

.overview-account-panel__loading {
  color: #64748b;
  font-size: 13px;
  line-height: 20px;
}

.overview-quota__user-section {
  padding-top: 16px;
  border-top: 1px solid #E7F5F3;
}

.overview-quota__user-title {
  margin: 0 0 14px;
  color: #115E59;
  font-size: 16px;
  font-weight: 800;
  line-height: 1.25;
}

.overview-quota dl {
  display: grid;
  grid-template-columns: 92px 1fr;
  gap: 14px 10px;
  margin: 0;
}

.overview-quota dt {
  color: #172554;
  font-size: 14px;
  line-height: 22px;
}

.overview-quota dd {
  margin: 0;
  color: #115E59;
  font-size: 14px;
  line-height: 22px;
  text-align: right;
}

.overview-quota__value-inline {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.overview-quota__upgrade-link {
  padding: 0;
  color: #0F766E;
  font: inherit;
  font-size: 14px;
  line-height: 22px;
  background: none;
  border: none;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.overview-quota__remaining {
  font-size: 12px;
}

.overview-quota__remaining--available {
  color: #C2410C;
}

.overview-quota__remaining--expired {
  color: #DC2626;
}

.overview-account-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 16px;
}

.overview-account-actions__btn {
  height: 34px;
  color: #115E59;
  font: inherit;
  font-size: 14px;
  background: #FFFFFF;
  border: 1px solid #E7F5F3;
  border-radius: 6px;
  cursor: pointer;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease;

  &:hover {
    color: #0F766E;
    border-color: #14B8A6;
  }
}

.overview-account-actions__btn--primary {
  color: #FFFFFF;
  background: #C2410C;
  border-color: #C2410C;

  &:hover {
    color: #FFFFFF;
    background: #0F766E;
    border-color: #0F766E;
  }
}
</style>
