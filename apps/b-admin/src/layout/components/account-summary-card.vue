<template>
  <div
    v-if="hasUser"
    class="account-summary"
    :class="{ 'account-summary--collapsed': collapsed }"
  >
    <div v-if="collapsed" class="account-summary__compact">
      <button
        type="button"
        class="account-summary__compact-avatar"
        :title="cardName"
        :aria-label="t('sidebar_account.open_account')"
        @click="goAccount"
      >
        {{ avatarText }}
      </button>
      <button
        type="button"
        class="account-summary__compact-action"
        :title="planName"
        :aria-label="t('sidebar_account.plans')"
        @click="openCollapsedDetails"
      >
        P
      </button>
    </div>

    <section v-else class="account-summary__card">
      <button
        type="button"
        class="account-summary__identity"
        :aria-label="t('sidebar_account.open_account')"
        @click="goAccount"
      >
        <span class="account-summary__avatar" aria-hidden="true">
          {{ avatarText }}
        </span>
        <span class="account-summary__identity-copy">
          <strong>{{ cardName }}</strong>
        </span>
        <span
          class="account-summary__status-dot"
          :class="`account-summary__status-dot--${statusTone}`"
          :title="statusText"
        ></span>
      </button>

      <div class="account-summary__plan-row">
        <button
          type="button"
          class="account-summary__plan-button"
          :aria-expanded="detailOpen ? 'true' : 'false'"
          @click="toggleDetails"
        >
          {{ t('sidebar_account.plans') }}
          <span :class="{ 'is-open': detailOpen }" aria-hidden="true">⌄</span>
        </button>
        <span class="account-summary__plan-name" :title="planName">
          {{ planName }}
        </span>
      </div>

      <transition name="account-details">
        <div v-if="detailOpen" class="account-summary__details">
          <div class="account-summary__details-head">
            <div>
              <span>{{ t('sidebar_account.current_plan') }}</span>
              <strong>{{ planName }}</strong>
            </div>
            <span v-if="isHighestPlan" class="account-summary__highest">
              {{ t('sidebar_account.highest') }}
            </span>
          </div>

          <div class="account-summary__service">
            <span
              class="account-summary__status-dot"
              :class="`account-summary__status-dot--${statusTone}`"
            ></span>
            <strong :class="`account-summary__status-text--${statusTone}`">
              {{ statusText }}
            </strong>
            <small v-if="expirationText">{{ expirationText }}</small>
          </div>

          <dl class="account-summary__quotas">
            <div>
              <dt>{{ t('sidebar_account.traffic') }}</dt>
              <dd :title="flowValue">{{ flowValue }}</dd>
            </div>
            <div>
              <dt>{{ t('sidebar_account.videos') }}</dt>
              <dd :title="videoValue">{{ videoValue }}</dd>
            </div>
            <div>
              <dt>{{ t('sidebar_account.storage') }}</dt>
              <dd :title="storageValue">{{ storageValue }}</dd>
            </div>
          </dl>

          <button
            type="button"
            class="account-summary__all-plans"
            @click="goPlans"
          >
            {{ t('sidebar_account.view_plan_details') }}
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </transition>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRouter } from '@/hooks/use-router';
import { useI18n } from '@/intl/i18n';
import { useDeployInfoStore } from '@/store/deploy-info';
import { useSystemSettingStore } from '@/store/system-setting';
import { useUserInfoStore } from '@/store/user-info';
import { getStoredAuthToken } from '@/utils/auth-session';
import { getUserMainInfoApi } from '@/apis/user';
import type { MainInfoData } from '@/types/user';
import {
  isPrivateUnlimitedCapacity,
  normalizePlanDisplayName
} from '@/pages/overview/utils/legacy-plan-display';
import { translatePackageDisplayName } from '@/utils/package-name-i18n';
import {
  formatOverviewServiceDate,
  resolveOverviewRemainingDays,
  resolveOverviewServiceStatus
} from '@/pages/overview/utils/user-service-panel';
import { ynToBool } from '@/utils/yn-to-bool';

const props = withDefaults(
  defineProps<{
    collapsed?: boolean;
  }>(),
  {
    collapsed: false
  }
);
const emit = defineEmits<{
  (event: 'request-expand'): void;
}>();

const router = useRouter();
const { t } = useI18n();
const userInfoStore = useUserInfoStore();
const deployInfoStore = useDeployInfoStore();
const systemSettingStore = useSystemSettingStore();
const { userInfo } = storeToRefs(userInfoStore);
const { billingEnabled } = storeToRefs(deployInfoStore);
const { language } = storeToRefs(systemSettingStore);

const mainInfo = ref<MainInfoData | null>(null);
const loading = ref(false);
const loadError = ref('');
const detailOpen = ref(false);

const hasUser = computed(() =>
  Boolean(userInfo.value?.name || userInfo.value?.email || userInfo.value?.childEmail)
);

const cardName = computed(
  () =>
    userInfo.value?.childusername ||
    userInfo.value?.name ||
    userInfo.value?.email?.split('@')[0] ||
    userInfo.value?.childEmail?.split('@')[0] ||
    'QRVidea'
);

const avatarText = computed(() => {
  const name = cardName.value.trim() || 'Q';
  return Array.from(name)[0]?.toUpperCase() || 'Q';
});

const planName = computed(() => {
  const packageType = mainInfo.value?.packageType;
  const safeName = normalizePlanDisplayName(packageType?.name, '');
  const translated = translatePackageDisplayName(
    t,
    safeName,
    packageType?.id == null ? null : Number(packageType.id)
  );
  if (translated) return translated;
  return billingEnabled.value
    ? t('sidebar_account.unknown_plan')
    : t('home_page.readiness_buyout_plan');
});

const remainingDays = computed(() =>
  resolveOverviewRemainingDays(mainInfo.value?.remainingDays)
);

const serviceStatus = computed(() =>
  resolveOverviewServiceStatus(
    userInfo.value?.status,
    Boolean(mainInfo.value?.packageType)
  )
);

const statusTone = computed(() => {
  if (remainingDays.value.kind === 'expired') return 'inactive';
  return serviceStatus.value.tone;
});

const statusText = computed(() => {
  if (loading.value) return t('sidebar_account.loading');
  if (loadError.value) return t('sidebar_account.unavailable');
  if (remainingDays.value.kind === 'expired') {
    return t('sidebar_account.status_expired');
  }
  if (remainingDays.value.kind === 'available') {
    return t('sidebar_account.status_active');
  }
  return t(serviceStatus.value.labelKey);
});

const expirationText = computed(() => {
  const date = formatOverviewServiceDate(
    mainInfo.value?.serviceExpiration,
    language.value
  );
  if (!date) return '';
  if (remainingDays.value.kind === 'available') {
    return t('sidebar_account.expires_with_days', {
      date,
      days: remainingDays.value.days ?? 0
    });
  }
  return t('sidebar_account.expires', { date });
});

const isUnlimited = computed(
  () =>
    !billingEnabled.value ||
    isPrivateUnlimitedCapacity(mainInfo.value?.spaceUsage) ||
    isPrivateUnlimitedCapacity(mainInfo.value?.flowUsage)
);

const isHighestPlan = computed(
  () =>
    !billingEnabled.value ||
    Number(mainInfo.value?.packageType?.id) === 9000 ||
    isUnlimited.value
);

const flowValue = computed(() => {
  const flow = mainInfo.value?.flowUsage;
  if (!flow) return loading.value ? '…' : '--';
  return `${flow.usedFormat} / ${flow.totalFormat}`;
});

const storageValue = computed(() => {
  const space = mainInfo.value?.spaceUsage;
  if (!space) return loading.value ? '…' : '--';
  return `${space.usedFormat} / ${space.totalFormat}`;
});

const videoValue = computed(() => {
  if (!mainInfo.value) return loading.value ? '…' : '--';
  return isUnlimited.value
    ? `${mainInfo.value.totalVideos} / ${t('sidebar_account.unlimited')}`
    : String(mainInfo.value.totalVideos);
});

function isChildAccount(): boolean {
  return ynToBool(userInfo.value?.isChild);
}

function goAccount() {
  router.push(
    isChildAccount() ? '/secure/change-password' : '/secure/account-info'
  );
}

function goPlans() {
  router.push('/solutions/plans');
}

function toggleDetails() {
  detailOpen.value = !detailOpen.value;
}

function openCollapsedDetails() {
  emit('request-expand');
  detailOpen.value = true;
}

async function loadMainInfo() {
  if (!getStoredAuthToken() || !hasUser.value) return;
  loading.value = true;
  loadError.value = '';
  try {
    mainInfo.value = await getUserMainInfoApi();
  } catch (error) {
    loadError.value =
      error instanceof Error
        ? error.message
        : t('sidebar_account.unavailable');
  } finally {
    loading.value = false;
  }
}

async function loadDeployInfo() {
  if (deployInfoStore.loaded) return;
  try {
    await deployInfoStore.fetchDeployInfo();
  } catch {
    // 保留本地部署模式的保守回退，不阻断账号卡展示。
  }
}

watch(
  () => userInfo.value?.userId || userInfo.value?.childuserid,
  () => {
    if (hasUser.value && !mainInfo.value && !loading.value) {
      void loadMainInfo();
    }
  }
);

onMounted(() => {
  void Promise.allSettled([loadDeployInfo(), loadMainInfo()]);
});
</script>

<style scoped lang="scss">
.account-summary {
  flex: 0 0 auto;
  min-width: 0;
}

.account-summary__card {
  margin: 0 10px 12px;
  padding: 10px;
  border: 1px solid #DCEBE7;
  border-radius: 15px;
  background:
    radial-gradient(circle at 95% 0%, rgb(20 184 166 / 9%), transparent 38%),
    #FFFFFF;
  box-shadow: 0 9px 24px rgb(15 23 42 / 6%);
}

.account-summary__identity {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 9px;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.account-summary__avatar {
  display: inline-flex;
  width: 36px;
  height: 36px;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  border-radius: 50%;
  background: #0F766E;
  box-shadow: 0 7px 16px rgb(15 118 110 / 18%);
  color: #FFFFFF;
  font-size: 14px;
  font-weight: 780;
}

.account-summary__identity-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 0;
}

.account-summary__identity-copy strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-summary__identity-copy strong {
  color: #1E293B;
  font-size: 12px;
  font-weight: 760;
}

.account-summary__plan-row {
  display: grid;
  grid-template-columns: 68px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid #EDF3F1;
}

.account-summary__plan-button {
  display: inline-flex;
  min-height: 30px;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 0 8px;
  border: 0;
  border-radius: 8px;
  background: #0F766E;
  color: #FFFFFF;
  font-family: inherit;
  font-size: 10px;
  font-weight: 720;
  cursor: pointer;
}

.account-summary__plan-button span {
  font-size: 11px;
  line-height: 1;
  transition: transform 160ms ease;
}

.account-summary__plan-button span.is-open {
  transform: rotate(180deg);
}

.account-summary__plan-name {
  overflow: hidden;
  color: #0F766E;
  font-size: 10px;
  font-weight: 700;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-summary__service {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  margin: 0 0 9px;
  color: #64748B;
  font-size: 9px;
}

.account-summary__status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #94A3B8;
}

.account-summary__status-dot--active {
  background: #14B8A6;
  box-shadow: 0 0 0 3px rgb(20 184 166 / 12%);
}

.account-summary__status-dot--inactive {
  background: #DC2626;
}

.account-summary__service strong {
  color: #64748B;
  font-size: 9px;
  font-weight: 700;
}

.account-summary__status-text--active {
  color: #0F766E !important;
}

.account-summary__status-text--inactive {
  color: #B91C1C !important;
}

.account-summary__service small {
  flex-basis: 100%;
  overflow: hidden;
  padding-left: 11px;
  color: #94A3B8;
  font-size: 8px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-summary__details {
  margin-top: 8px;
  padding-top: 9px;
  border-top: 1px solid #EDF3F1;
}

.account-summary__details-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.account-summary__details-head > div {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.account-summary__details-head > div span {
  color: #94A3B8;
  font-size: 8px;
}

.account-summary__details-head > div strong {
  overflow: hidden;
  color: #172554;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-summary__highest {
  flex: 0 0 auto;
  padding: 3px 6px;
  border: 1px solid #B9E6DC;
  border-radius: 999px;
  background: #ECFBF6;
  color: #0F766E;
  font-size: 8px;
  font-weight: 750;
}

.account-summary__quotas {
  display: grid;
  gap: 6px;
  margin: 0;
}

.account-summary__quotas > div {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.account-summary__quotas dt {
  flex: 0 0 auto;
  color: #64748B;
  font-size: 10px;
}

.account-summary__quotas dd {
  overflow: hidden;
  margin: 0;
  color: #172554;
  font-size: 10px;
  font-weight: 650;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-summary__all-plans {
  display: flex;
  width: 100%;
  min-height: 30px;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  padding: 0 9px;
  border: 1px solid #B9E6DC;
  border-radius: 8px;
  background: #F2FBF8;
  color: #0F766E;
  font-family: inherit;
  font-size: 9px;
  font-weight: 720;
  cursor: pointer;
}

.account-summary__all-plans:hover,
.account-summary__plan-button:hover {
  filter: brightness(0.97);
}

.account-summary__compact {
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 6px;
  padding: 0 0 12px;
}

.account-summary__compact-avatar,
.account-summary__compact-action {
  display: inline-flex;
  width: 38px;
  height: 38px;
  align-items: center;
  justify-content: center;
  border: 1px solid #DCEBE7;
  border-radius: 12px;
  background: #FFFFFF;
  color: #0F766E;
  font-family: inherit;
  font-size: 12px;
  font-weight: 760;
  cursor: pointer;
}

.account-summary__compact-action {
  min-height: 28px;
  height: 28px;
  font-size: 10px;
}

.account-summary__compact-avatar {
  border-radius: 50%;
  background: #0F766E;
  color: #FFFFFF;
}

.account-summary__compact-action:hover,
.account-summary__compact-avatar:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 15px rgb(15 118 110 / 12%);
}

.account-details-enter-active,
.account-details-leave-active {
  overflow: hidden;
  transition:
    opacity 160ms ease,
    max-height 180ms ease;
}

.account-details-enter-from,
.account-details-leave-to {
  max-height: 0;
  opacity: 0;
}

.account-details-enter-to,
.account-details-leave-from {
  max-height: 240px;
  opacity: 1;
}

@media (width <= 760px) {
  .account-summary__card {
    margin: 0 0 14px;
  }
}
</style>
