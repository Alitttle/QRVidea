<template>
  <main class="solution-page">
    <section class="solution-hero plans-hero">
      <span class="solution-kicker">{{ t('common_nav.solutions_plans') }}</span>
      <h1>{{ t('account_upgrade.page_title') }}</h1>
      <p class="solution-hero__lead">{{ copy.plans.lead }}</p>
      <div class="solution-actions">
        <router-link
          class="solution-button solution-button--primary"
          to="/solutions/trial"
        >
          {{ copy.common.startTrial }}
        </router-link>
        <router-link class="solution-button" to="/solutions/acceptance">
          {{ t('common_nav.solutions_acceptance') }}
        </router-link>
      </div>
    </section>

    <section class="solution-section" aria-labelledby="plan-picker-title">
      <header class="solution-section__head">
        <div>
          <h2 id="plan-picker-title">{{ copy.plans.selectTitle }}</h2>
        </div>
        <p>{{ copy.plans.selectLead }}</p>
      </header>

      <div class="solution-cycle-switch" role="group" :aria-label="t('plan_mx.cycle_monthly')">
        <button
          v-for="item in PLAN_BILLING_CYCLES"
          :key="item"
          type="button"
          class="solution-cycle-switch__btn"
          :class="{ 'is-active': cycle === item }"
          :aria-pressed="cycle === item"
          @click="cycle = item"
        >
          <span>{{ t(`plan_mx.cycle_${item}`) }}</span>
          <span v-if="item === 'annual'" class="solution-cycle-switch__pill">
            {{ t('plan_mx.cycle_save', { pct: annualSavingPercent }) }}
          </span>
        </button>
      </div>

      <div class="solution-grid solution-grid--4 solution-grid--compare">
        <article
          v-for="plan in planCards"
          :key="plan.productId"
          class="solution-plan-card"
          :class="{ 'is-selected': plan.productId === selectedPlanId }"
        >
          <div class="solution-plan-card__top">
            <span v-if="plan.badge" class="solution-plan-card__badge">
              {{ plan.badge }}
            </span>
            <h3>{{ plan.title }}</h3>
            <div class="solution-plan-card__price">
              <strong>{{ plan.price }}</strong>
              <small>{{ plan.period }}</small>
            </div>
          </div>
          <ul>
            <li v-for="row in plan.rows" :key="row">
              <span aria-hidden="true">✓</span>
              {{ row }}
            </li>
          </ul>
          <button
            type="button"
            class="solution-button"
            :aria-pressed="plan.productId === selectedPlanId"
            @click="selectPlan(plan.productId, true)"
          >
            {{
              plan.productId === selectedPlanId
                ? copy.plans.selected
                : copy.common.viewDetails
            }}
          </button>
        </article>
      </div>
    </section>

    <section
      v-if="selectedPlan"
      id="selected-plan-detail"
      class="solution-section solution-detail"
      aria-labelledby="selected-plan-title"
    >
      <div class="solution-detail__head">
        <div>
          <span class="solution-kicker">{{ copy.plans.detailTitle }}</span>
          <h2 id="selected-plan-title">{{ selectedPlan.title }}</h2>
          <p>{{ copy.plans.detailLead }}</p>
        </div>
        <div class="solution-detail__price">
          <strong>{{ selectedPlan.price }}</strong>
          <small>{{ selectedPlan.period }}</small>
        </div>
      </div>

      <dl class="solution-detail__facts">
        <div>
          <dt>{{ t('plan_compare.table.feature_compare') }}</dt>
          <dd>{{ copy.plans.accountNote }}</dd>
        </div>
        <div>
          <dt>{{ t('account_upgrade.compare_link') }}</dt>
          <dd>{{ comparisonSummary }}</dd>
        </div>
      </dl>

      <div class="solution-detail__benefits">
        <article
          v-for="group in PLAN_FEATURE_GROUPS"
          :key="group.id"
          class="solution-card"
        >
          <h3>{{ t(`plan_mx.${group.titleKey}`) }}</h3>
          <div
            v-for="row in group.rows"
            :key="row.id"
            class="solution-detail__row"
          >
            <span>{{ t(`plan_mx.${row.labelKey}`) }}</span>
            <strong>
              <span
                v-if="selectedTierCell(row).kind === 'check'"
                class="solution-detail__check"
              >
                ✓
              </span>
              <span
                v-else-if="isCrossCell(selectedTierCell(row))"
                class="solution-detail__check"
              >
                —
              </span>
              <span v-else>{{ cellLabel(selectedTierCell(row)) }}</span>
            </strong>
          </div>
        </article>
      </div>

      <footer class="solution-detail__footer">
        <div>
          <strong>{{ copy.plans.paymentNote }}</strong>
          <small>{{ copy.plans.trialNote }}</small>
        </div>
        <div class="solution-actions">
          <router-link
            v-if="trialAccess.allowed && showTrialForSelected"
            class="solution-button solution-button--primary"
            to="/solutions/trial"
          >
            {{ copy.common.startTrial }}
          </router-link>
          <button
            v-if="onlineCheckoutAvailable"
            type="button"
            class="solution-button solution-button--primary"
            :disabled="payingProductId !== null"
            @click="handlePay"
          >
            <span
              v-if="payingProductId === selectedPlan.productId"
              class="solution-button__spinner"
              aria-hidden="true"
            ></span>
            {{ copy.common.pay }}
          </button>
          <button
            v-else
            type="button"
            class="solution-button solution-button--primary"
            :disabled="!paymentModeReady"
            @click="openPurchaseRequest"
          >
            {{ t('plan_mx.private_purchase_request') }}
          </button>
        </div>
      </footer>
    </section>

    <section class="solution-section">
      <header class="solution-section__head">
        <div>
          <h2>{{ t('plan_compare.section_title') }}</h2>
        </div>
        <p>{{ t('plan_compare.section_subtitle') }}</p>
      </header>
      <div class="solution-table-wrap">
        <table class="solution-table">
          <thead>
            <tr>
              <th>{{ t('plan_compare.table.feature_compare') }}</th>
              <th v-for="plan in planCards" :key="plan.productId">
                {{ plan.title }}
                <small>{{ plan.price }} {{ plan.periodShort }}</small>
              </th>
            </tr>
          </thead>
          <tbody>
            <template v-for="group in PLAN_FEATURE_GROUPS">
              <tr
                :key="`category-${group.id}`"
                class="solution-table__category"
              >
                <th :colspan="planCards.length + 1">
                  {{ t(`plan_mx.${group.titleKey}`) }}
                </th>
              </tr>
              <tr v-for="row in group.rows" :key="row.id">
                <th>{{ t(`plan_mx.${row.labelKey}`) }}</th>
                <td v-for="plan in planCards" :key="`${row.id}-${plan.productId}`">
                  <span
                    v-if="row.cells[plan.tierId].kind === 'check'"
                    class="solution-detail__check"
                  >
                    ✓
                  </span>
                  <span
                    v-else-if="isCrossCell(row.cells[plan.tierId])"
                    class="solution-detail__check"
                  >
                    —
                  </span>
                  <template v-else>{{ cellLabel(row.cells[plan.tierId]) }}</template>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </section>

    <teleport to="body">
      <transition name="purchase-dialog">
        <div
          v-if="purchaseDialogOpen"
          class="solution-purchase-dialog-root"
          @click.self="closePurchaseRequest"
        >
          <section
            class="solution-purchase-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="purchase-dialog-title"
          >
            <header>
              <div>
                <span>{{ t('plan_mx.private_purchase_kicker') }}</span>
                <h2 id="purchase-dialog-title">
                  {{
                    t(
                      purchaseSubmitted
                        ? 'plan_mx.private_purchase_success_title'
                        : 'plan_mx.private_purchase_title'
                    )
                  }}
                </h2>
              </div>
              <button
                type="button"
                :aria-label="t('plan_mx.private_purchase_close')"
                @click="closePurchaseRequest"
              >
                ×
              </button>
            </header>

            <div v-if="purchaseSubmitted" class="purchase-success">
              <p>
                {{
                  t('plan_mx.private_purchase_success_desc', {
                    orderId: purchaseOrder?.id || ''
                  })
                }}
              </p>
              <p v-if="purchaseError" class="purchase-form__error" role="alert">
                {{ purchaseError }}
              </p>
              <dl>
                <div>
                  <dt>{{ t('plan_mx.private_purchase_plan') }}</dt>
                  <dd>{{ purchaseOrder?.plan }}</dd>
                </div>
                <div>
                  <dt>{{ t('plan_mx.private_purchase_total') }}</dt>
                  <dd>{{ purchaseOrder?.amount }}</dd>
                </div>
              </dl>
              <div class="purchase-dialog__actions">
                <button type="button" class="solution-button" @click="copyOrder">
                  {{ t('plan_mx.private_purchase_copy_order') }}
                </button>
                <a
                  class="solution-button solution-button--primary"
                  :href="supportUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {{ t('plan_mx.private_purchase_support') }}
                </a>
              </div>
            </div>

            <form v-else class="purchase-form" @submit.prevent="submitPurchase">
              <p class="purchase-form__lead">
                {{ t('plan_mx.private_purchase_desc') }}
              </p>
              <dl class="purchase-plan-summary">
                <div>
                  <dt>{{ t('plan_mx.private_purchase_plan') }}</dt>
                  <dd>{{ selectedPlan.title }}</dd>
                </div>
                <div>
                  <dt>{{ t('plan_mx.private_purchase_cycle') }}</dt>
                  <dd>{{ t(`plan_mx.cycle_${cycle}`) }}</dd>
                </div>
                <div>
                  <dt>{{ t('plan_mx.private_purchase_total') }}</dt>
                  <dd>{{ selectedPlan.price }} {{ selectedPlan.period }}</dd>
                </div>
              </dl>
              <label>
                <span>{{ t('plan_mx.private_purchase_contact') }}</span>
                <input
                  v-model.trim="purchaseEmail"
                  type="email"
                  required
                  autocomplete="email"
                  :placeholder="
                    t('plan_mx.private_purchase_contact_placeholder')
                  "
                />
              </label>
              <label>
                <span>{{ t('plan_mx.private_purchase_note') }}</span>
                <textarea
                  v-model.trim="purchaseNote"
                  maxlength="500"
                  :placeholder="
                    t('plan_mx.private_purchase_note_placeholder')
                  "
                ></textarea>
              </label>
              <p v-if="purchaseError" class="purchase-form__error" role="alert">
                {{ purchaseError }}
              </p>
              <div class="purchase-dialog__actions">
                <button
                  type="button"
                  class="solution-button"
                  @click="closePurchaseRequest"
                >
                  {{ t('plan_mx.private_purchase_cancel') }}
                </button>
                <button
                  type="submit"
                  class="solution-button solution-button--primary"
                  :disabled="purchaseSubmitting"
                >
                  {{ t('plan_mx.private_purchase_submit') }}
                </button>
              </div>
            </form>
          </section>
        </div>
      </transition>
    </teleport>
  </main>
</template>

<script lang="ts" setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useI18n } from '@/intl/i18n';
import { useRoute, useRouter } from '@/hooks/use-router';
import { useDeployInfoStore } from '@/store/deploy-info';
import { useUserInfoStore } from '@/store/user-info';
import {
  PLAN_BILLING_CYCLES,
  PLAN_FEATURE_GROUPS,
  PLAN_TIERS,
  RESOURCE_PACKS,
  PLAN_TRIAL_TIER_ID,
  formatPlanQuotaRows,
  type PlanBillingCycle,
  type PlanFeatureCell,
  type PlanTierDef,
} from '@/constants/plan-mx';

import { useToast } from '@polyv/vue-components';
import { useSolutionsCopy } from './solutions-copy';
import { resolveTrialAccess } from '@/utils/trial-access';
import { formatAccountUpgradeAmount } from '@/utils/account-upgrade-currency';
import { startStripePackageCheckout } from '@/pages/account/upgrade-checkout';
import { getDeployInfoApi } from '@/apis/deploy-info';
import { openAuthEntry } from '@/utils/auth-entry';
import {
  getBillingCheckoutStatusApi,
  reconcileBillingPaymentsApi,
} from '@/apis/billing';

const { t, currentLang } = useI18n();
const { toast } = useToast();
const copy = useSolutionsCopy();
const route = useRoute();
const router = useRouter();
const userInfoStore = useUserInfoStore();
const deployInfoStore = useDeployInfoStore();
const { userInfo } = storeToRefs(userInfoStore);
const { billingEnabled } = storeToRefs(deployInfoStore);
const isPrivateBuild =
  String(import.meta.env.VITE_DEPLOY_MODE || '').toLowerCase() === 'private';
const paymentModeReady = ref(false);
const onlineCheckoutAvailable = ref(false);
const selectedPlanId = ref(1);
// 默认按月展示价格，按年为可切换选项
const cycle = ref<PlanBillingCycle>('monthly');

const hasUser = computed(() =>
  Boolean(userInfo.value?.name || userInfo.value?.email)
);

const trialAccess = computed(() =>
  resolveTrialAccess(userInfo.value?.packageType)
);

// 试用入口只跟随「专业版」：其它套餐的详情页不展示试用按钮
const showTrialForSelected = computed(
  () => selectedPlan.value?.tierId === PLAN_TRIAL_TIER_ID
);

const annualSavingPercent = computed(() => {
  const anchor = PLAN_TIERS.find((tier) => tier.id === 'pro');
  if (!anchor) return 17;
  const save = 1 - anchor.price.annual / (anchor.price.monthly * 12);
  return Math.round(save * 100);
});

const currencySymbol = computed(() => t('account_upgrade.currency_symbol'));

const planCards = computed(() =>
  PLAN_TIERS.map((tier) => {
    const price = tier.price[cycle.value];
    return {
      productId: tier.productId ?? 1,
      tierId: tier.id,
      tier,
      title: t(`plan_mx.${tier.nameKey}`),
      badge: tier.badgeKey ? t(`plan_mx.${tier.badgeKey}`) : '',
      price: `${currencySymbol.value}${formatAccountUpgradeAmount(price)}`,
      period: t(
        cycle.value === 'annual' ? 'plan_mx.per_year' : 'plan_mx.per_month',
      ),
      rows: formatPlanQuotaRows(tier, t),
    };
  })
);

const selectedPlan = computed(
  () =>
    planCards.value.find((plan) => plan.productId === selectedPlanId.value) ||
    planCards.value[0]
);

const selectedTier = computed((): PlanTierDef => selectedPlan.value.tier);

const comparisonSummary = computed(() =>
  t(`plan_mx.${selectedTier.value.taglineKey}`)
);

const payingProductId = ref<number | null>(null);
const purchaseDialogOpen = ref(false);
const purchaseSubmitting = ref(false);
const purchaseSubmitted = ref(false);
const purchaseEmail = ref('');
const purchaseNote = ref('');
const purchaseError = ref('');
const purchaseOrder = ref<{
  id: string;
  plan: string;
  amount: string;
  cycle: string;
  email: string;
  note: string;
  createdAt: string;
  status: 'pending';
} | null>(null);

const supportUrl = 'https://www.qrveo.com/contact/?tid=info4';
const PURCHASE_REQUEST_STORAGE_KEY = 'qrveo-private-purchase-requests';

function unwrapDeployInfo(value: unknown) {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  return record.data && typeof record.data === 'object'
    ? (record.data as Record<string, unknown>)
    : record;
}

async function resolvePaymentMode() {
  try {
    const serverInfo = unwrapDeployInfo(await getDeployInfoApi());
    const serverOnlineCheckout =
      typeof serverInfo?.billingEnabled === 'boolean'
        ? serverInfo.billingEnabled
        : billingEnabled.value;
    onlineCheckoutAvailable.value =
      !isPrivateBuild && serverOnlineCheckout === true;
  } catch {
    onlineCheckoutAvailable.value = false;
  } finally {
    paymentModeReady.value = true;
  }
}

function openPurchaseRequest() {
  if (!paymentModeReady.value) return;
  purchaseSubmitted.value = false;
  purchaseError.value = '';
  purchaseEmail.value = String(userInfo.value?.email || '').trim();
  purchaseNote.value = '';
  purchaseOrder.value = null;
  purchaseDialogOpen.value = true;
}

function closePurchaseRequest() {
  if (purchaseSubmitting.value) return;
  purchaseDialogOpen.value = false;
}

function createPurchaseOrder() {
  const timestamp = new Date();
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return {
    id: `QRV-${timestamp.getTime().toString(36).toUpperCase()}-${suffix}`,
    plan: selectedPlan.value.title,
    amount: `${selectedPlan.value.price} ${selectedPlan.value.period}`,
    cycle: t(`plan_mx.cycle_${cycle.value}`),
    email: purchaseEmail.value,
    note: purchaseNote.value,
    createdAt: timestamp.toISOString(),
    status: 'pending' as const
  };
}

function orderDetailsText(order: NonNullable<typeof purchaseOrder.value>) {
  return t('plan_mx.private_purchase_order_line', {
    orderId: order.id,
    plan: order.plan,
    cycle: order.cycle,
    amount: order.amount,
    email: order.email
  });
}

async function submitPurchase() {
  if (purchaseSubmitting.value) return;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(purchaseEmail.value)) {
    purchaseError.value = t('plan_mx.private_purchase_email_invalid');
    return;
  }
  purchaseSubmitting.value = true;
  purchaseError.value = '';
  const order = createPurchaseOrder();
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(PURCHASE_REQUEST_STORAGE_KEY) || '[]'
    );
    const requests = Array.isArray(stored) ? stored : [];
    requests.unshift(order);
    window.localStorage.setItem(
      PURCHASE_REQUEST_STORAGE_KEY,
      JSON.stringify(requests.slice(0, 50))
    );
  } catch {
    purchaseError.value = t('plan_mx.private_purchase_storage_error');
  }
  purchaseOrder.value = order;
  purchaseSubmitted.value = true;
  purchaseSubmitting.value = false;
}

async function copyOrder() {
  if (!purchaseOrder.value) return;
  try {
    await navigator.clipboard.writeText(orderDetailsText(purchaseOrder.value));
    toast.success(t('plan_mx.private_purchase_copied'));
  } catch {
    toast.error(t('plan_mx.private_purchase_copy_failed'));
  }
}

/**
 * 支付：全程留在本应用内，直接发起 Stripe Checkout。
 * 原先这里是 externalPayment + buildPaymentDocumentUrl 拼出的
 * 第三方厂商的支付文档页外链，会把用户跳出站点。
 */
async function handlePay() {
  const productId = selectedPlan.value?.productId;
  if (!productId) {
    return;
  }
  if (!hasUser.value) {
    // 未登录先登录，登录后带 productId 回到本页继续支付
    openAuthEntry(
      'login',
      `/solutions/plans?buyProductId=${encodeURIComponent(String(productId))}`
    );
    return;
  }
  if (!onlineCheckoutAvailable.value) {
    openPurchaseRequest();
    return;
  }
  if (payingProductId.value !== null) {
    return;
  }
  payingProductId.value = productId;
  try {
    await startStripePackageCheckout(productId);
  } catch {
    toast.error(t('account_upgrade.payment_checkout_failed'));
  } finally {
    payingProductId.value = null;
  }
}

/** 处理 Stripe 回跳与「登录后继续支付」的自动发起 */
async function handleCheckoutQuery() {
  const buyProductId = route.query.buyProductId as string | undefined;
  const payment = route.query.payment as string | undefined;
  const sessionId = route.query.session_id as string | undefined;

  if (payment === 'success' && sessionId) {
    try {
      await reconcileBillingPaymentsApi();
      const status = await getBillingCheckoutStatusApi(sessionId);
      if (status?.status === 'complete') {
        await userInfoStore.getUserInfo(true);
        toast.success(t('account_upgrade.payment_success'));
      }
    } catch {
      toast.warning(t('account_upgrade.payment_pending_confirm'));
    }
    await router.replace({
      path: '/solutions/plans',
      query: route.query.embed ? { embed: route.query.embed } : {}
    });
    return;
  }
  if (payment === 'cancelled') {
    toast.warning(t('account_upgrade.payment_cancelled'));
    await router.replace({
      path: '/solutions/plans',
      query: route.query.embed ? { embed: route.query.embed } : {}
    });
    return;
  }
  if (buyProductId && hasUser.value) {
    const pid = Number(buyProductId);
    if (!Number.isNaN(pid)) {
      await router.replace({
        path: '/solutions/plans',
        query: { ...route.query, plan: String(pid) }
      });
      selectedPlanId.value = pid;
      await handlePay();
    }
  }
}
function isCrossCell(cell: PlanFeatureCell) {
  return cell.kind === 'cross';
}

function cellLabel(cell: PlanFeatureCell) {
  if (cell.kind !== 'text') {
    return '';
  }
  return t(`plan_mx.${cell.i18nKey}`, cell.params || {});
}

function selectedTierCell(row: { cells: Record<string, PlanFeatureCell> }) {
  return row.cells[selectedTier.value.id];
}
async function selectPlan(productId: number, scroll: boolean) {
  selectedPlanId.value = productId;
  await router.replace({
    path: '/solutions/plans',
    query: { ...route.query, plan: String(productId) }
  });
  if (!scroll) return;
  await nextTick();
  document.getElementById('selected-plan-detail')?.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
}

onMounted(async () => {
  await resolvePaymentMode();
  await handleCheckoutQuery();
  const requested = Number(route.query.plan);
  if (
    Number.isFinite(requested) &&
    PLAN_TIERS.some((tier) => (tier.productId ?? 0) === requested)
  ) {
    selectedPlanId.value = requested;
    nextTick(() => {
      document.getElementById('selected-plan-detail')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    });
  }
});
</script>

<style scoped lang="scss">

.plans-hero {
  min-height: 340px;
  background:
    linear-gradient(
      90deg,
      rgb(255 255 255 / 97%) 0%,
      rgb(255 255 255 / 93%) 42%,
      rgb(255 255 255 / 62%) 68%,
      rgb(255 255 255 / 18%) 100%
    ),
    url('../../../public/images/plans-pricing-bg.jpg') 76% center / cover no-repeat;
}

.plans-hero::after {
  display: none;
}

@media (width <= 640px) {
  .plans-hero {
    min-height: 0;
    background:
      linear-gradient(
        90deg,
        rgb(255 255 255 / 96%),
        rgb(255 255 255 / 84%)
      ),
      url('../../../public/images/plans-pricing-bg.jpg') 72% center / cover no-repeat;
  }
}

.solution-button__spinner {
  width: 12px;
  height: 12px;
  border: 2px solid rgb(255 255 255 / 45%);
  border-top-color: #FFFFFF;
  border-radius: 50%;
  animation: solution-cta-spin 720ms linear infinite;
}

@keyframes solution-cta-spin {
  to {
    transform: rotate(360deg);
  }
}

.solution-pay-note {
  margin: 0;
  color: #64748B;
  font-size: 12.5px;
  line-height: 1.6;
}

.solution-purchase-dialog-root {
  position: fixed;
  z-index: 2600;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgb(15 23 42 / 38%);
  backdrop-filter: blur(5px);
}

.solution-purchase-dialog {
  width: min(580px, 100%);
  max-height: min(88vh, 760px);
  overflow: auto;
  border: 1px solid rgb(184 231 220 / 80%);
  border-radius: 20px;
  background:
    radial-gradient(circle at 94% 0, rgb(15 118 110 / 11%), transparent 32%),
    #FFFFFF;
  box-shadow: 0 28px 90px rgb(15 23 42 / 24%);
}

.solution-purchase-dialog > header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  padding: 22px 24px 14px;
}

.solution-purchase-dialog > header span,
.purchase-form__lead,
.purchase-plan-summary dt {
  color: #64748B;
}

.solution-purchase-dialog > header span {
  font-size: 9px;
  font-weight: 750;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.solution-purchase-dialog > header h2 {
  margin: 5px 0 0;
  color: #172554;
  font-size: 24px;
}

.solution-purchase-dialog > header button {
  display: inline-flex;
  width: 34px;
  height: 34px;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  border: 1px solid #DCEBE7;
  border-radius: 10px;
  background: #FFFFFF;
  color: #64748B;
  font-size: 20px;
  cursor: pointer;
}

.purchase-form,
.purchase-success {
  padding: 0 24px 24px;
}

.purchase-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.purchase-form__lead,
.purchase-success > p {
  margin: 0;
  color: #475569;
  font-size: 12px;
  line-height: 1.75;
}

.purchase-plan-summary,
.purchase-success dl {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}

.purchase-plan-summary > div,
.purchase-success dl > div {
  min-width: 0;
  padding: 12px;
  border: 1px solid #E7F5F3;
  border-radius: 12px;
  background: #F8FCFA;
}

.purchase-plan-summary dt,
.purchase-success dt {
  font-size: 9px;
}

.purchase-plan-summary dd,
.purchase-success dd {
  overflow: hidden;
  margin: 5px 0 0;
  color: #172554;
  font-size: 12px;
  font-weight: 680;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.purchase-form label {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.purchase-form label > span {
  color: #334155;
  font-size: 11px;
  font-weight: 650;
}

.purchase-form input,
.purchase-form textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  border: 1px solid #DCEBE7;
  border-radius: 10px;
  background: #FFFFFF;
  color: #172554;
  font: inherit;
  font-size: 12px;
  outline: none;
}

.purchase-form input {
  height: 42px;
}

.purchase-form textarea {
  min-height: 88px;
  resize: vertical;
}

.purchase-form input:focus,
.purchase-form textarea:focus {
  border-color: #14B8A6;
  box-shadow: 0 0 0 3px rgb(15 118 110 / 9%);
}

.purchase-form__error {
  margin: 0;
  color: #C2414B;
  font-size: 10.5px;
}

.purchase-dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.purchase-success dl {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 16px 0;
}

.purchase-success .purchase-dialog__actions {
  margin-top: 18px;
}

.purchase-dialog-enter-active,
.purchase-dialog-leave-active {
  transition: opacity 160ms ease;
}

.purchase-dialog-enter-active .solution-purchase-dialog,
.purchase-dialog-leave-active .solution-purchase-dialog {
  transition: transform 180ms ease;
}

.purchase-dialog-enter,
.purchase-dialog-leave-to,
.purchase-dialog-enter .solution-purchase-dialog,
.purchase-dialog-leave-to .solution-purchase-dialog {
  opacity: 0;
}

.purchase-dialog-enter .solution-purchase-dialog,
.purchase-dialog-leave-to .solution-purchase-dialog {
  transform: translateY(10px) scale(0.98);
}

.solution-grid--compare {
  grid-auto-flow: column;
  grid-auto-columns: minmax(232px, 1fr);
  align-items: stretch;
  scroll-snap-type: x proximity;
  -webkit-overflow-scrolling: touch;
}

.solution-grid--compare .solution-plan-card {
  scroll-snap-align: start;
}

@media (width <= 1180px) {
  .solution-grid--compare {
    grid-template-columns: none;
    gap: 12px;
    margin: 0 -4px;
    padding: 2px 4px 10px;
    overflow-x: auto;
    scrollbar-gutter: stable;
  }

  .solution-grid--compare::-webkit-scrollbar {
    height: 8px;
  }

  .solution-grid--compare::-webkit-scrollbar-thumb {
    border-radius: 4px;
    background: rgb(23 37 84 / 16%);
  }

  .solution-grid--compare::-webkit-scrollbar-track {
    background: rgb(241 245 249 / 60%);
  }
}

.solution-cycle-switch {
  display: inline-flex;
  gap: 4px;
  margin-bottom: 16px;
  padding: 5px;
  border: 1px solid #E7F5F3;
  border-radius: 999px;
  background: #FFFFFF;
  box-shadow: 0 6px 18px rgb(17 94 89 / 6%);
}

.solution-cycle-switch__btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #475569;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 620;
  cursor: pointer;
  transition:
    background-color 160ms ease,
    color 160ms ease;
}

.solution-cycle-switch__btn:hover {
  color: #172554;
}

.solution-cycle-switch__btn.is-active {
  background: #0F766E;
  color: #FFFFFF;
}

.solution-cycle-switch__pill {
  padding: 2px 7px;
  border-radius: 6px;
  background: rgb(15 118 110 / 14%);
  color: #0F766E;
  font-size: 10.5px;
  font-weight: 750;
}

.solution-cycle-switch__btn.is-active .solution-cycle-switch__pill {
  background: rgb(255 255 255 / 18%);
  color: #FFFFFF;
}

.solution-table th small {
  display: block;
  margin-top: 4px;
  color: #0F766E;
  font-size: 11px;
  font-weight: 640;
}
.solution-plan-card {
  display: flex;
  flex-direction: column;
  padding: 24px;
  border: 1px solid #E7F5F3;
  border-radius: 18px;
  background: #FFFFFF;
  box-shadow: 0 14px 42px rgb(23 37 84 / 5%);
  transition:
    border-color 180ms ease,
    box-shadow 180ms ease,
    transform 180ms ease;
}

.solution-plan-card.is-selected {
  border-color: #14B8A6;
  background:
    radial-gradient(circle at 100% 0, rgb(15 118 110 / 10%), transparent 38%),
    #E7F5F3;
  box-shadow: 0 22px 54px rgb(15 118 110 / 10%);
}

.solution-plan-card__top {
  position: relative;
}

.solution-plan-card__top h3 {
  margin: 7px 0 0;
  color: #172554;
  font-size: 22px;
}

.solution-plan-card__badge {
  display: inline-flex;
  padding: 4px 8px;
  border-radius: 6px;
  background: #F8FAFC;
  color: #0F766E;
  font-size: 10px;
  font-weight: 720;
}

.solution-plan-card__price {
  display: flex;
  align-items: baseline;
  gap: 5px;
  margin-top: 18px;
}

.solution-plan-card__price strong {
  color: #172554;
  font-size: 30px;
}

.solution-plan-card__price small {
  color: #64748B;
  font-size: 11px;
}

.solution-plan-card ul {
  display: grid;
  flex: 1;
  gap: 10px;
  margin: 20px 0;
  padding: 0;
  list-style: none;
}

.solution-plan-card li {
  display: flex;
  gap: 8px;
  color: #475569;
  font-size: 12px;
  line-height: 1.55;
}

.solution-plan-card li span {
  color: #0F766E;
  font-weight: 800;
}

.solution-detail {
  scroll-margin-top: 86px;
  padding: 28px;
  border: 1px solid #E7F5F3;
  border-radius: 22px;
  background:
    radial-gradient(circle at 95% 0, rgb(15 118 110 / 10%), transparent 35%),
    #FFFFFF;
  box-shadow: 0 24px 70px rgb(17 94 89 / 8%);
}

.solution-detail__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
}

.solution-detail__head h2 {
  margin: 10px 0 0;
  color: #172554;
  font-size: 34px;
}

.solution-detail__head p {
  margin: 8px 0 0;
  color: #64748B;
  line-height: 1.7;
}

.solution-detail__price {
  text-align: right;
}

.solution-detail__price strong {
  display: block;
  color: #172554;
  font-size: 32px;
}

.solution-detail__price small {
  color: #64748B;
}

.solution-detail__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 22px 0 0;
}

.solution-detail__facts div {
  padding: 14px 16px;
  border-radius: 12px;
  background: #F8FAFC;
}

.solution-detail__facts dt {
  color: #64748B;
  font-size: 10px;
}

.solution-detail__facts dd {
  margin: 5px 0 0;
  color: #172554;
  font-size: 12px;
  font-weight: 620;
}

.solution-detail__benefits {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-top: 18px;
}

.solution-detail__benefits h3 {
  margin-top: 0;
}

.solution-detail__row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border-bottom: 1px solid #E7F5F3;
  color: #475569;
  font-size: 12px;
}

.solution-detail__row:last-child {
  border-bottom: 0;
}

.solution-detail__row strong {
  max-width: 58%;
  color: #172554;
  font-weight: 620;
  text-align: right;
}

.solution-detail__check {
  color: #115E59;
  font-weight: 800;
}

.solution-detail__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-top: 22px;
  padding-top: 20px;
  border-top: 1px solid #E7F5F3;
}

.solution-detail__footer > div:first-child {
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-width: 520px;
}

.solution-detail__footer strong {
  color: #172554;
  font-size: 12px;
}

.solution-detail__footer small {
  color: #64748B;
  font-size: 10.5px;
  line-height: 1.55;
}

.solution-table__category th {
  color: #0F766E;
  background: #F8FAFC;
  font-size: 10px;
  letter-spacing: 0.05em;
}

@media (width <= 760px) {
  .solution-purchase-dialog-root {
    align-items: flex-end;
    padding: 10px 10px 120px;
  }

  .solution-purchase-dialog {
    max-height: calc(100dvh - 140px);
    border-radius: 18px 18px 12px 12px;
  }

  .solution-purchase-dialog > header {
    padding: 19px 18px 12px;
  }

  .purchase-form,
  .purchase-success {
    padding: 0 18px 18px;
  }

  .purchase-plan-summary,
  .purchase-success dl {
    grid-template-columns: 1fr;
  }

  .purchase-dialog__actions {
    flex-direction: column-reverse;
  }

  .purchase-dialog__actions > * {
    width: 100%;
  }

  .solution-detail {
    padding: 20px;
  }

  .solution-detail__head,
  .solution-detail__footer {
    align-items: flex-start;
    flex-direction: column;
  }

  .solution-detail__price {
    text-align: left;
  }

  .solution-detail__facts,
  .solution-detail__benefits {
    grid-template-columns: 1fr;
  }

  .solution-detail__footer .solution-actions,
  .solution-detail__footer .solution-button {
    width: 100%;
  }
}

@media (width > 760px) and (width <= 900px) {
  .solution-purchase-dialog-root {
    padding-bottom: 120px;
  }

  .solution-purchase-dialog {
    max-height: calc(100dvh - 140px);
  }
}
</style>
