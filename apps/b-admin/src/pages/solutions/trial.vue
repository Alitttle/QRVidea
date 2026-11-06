<template>
  <main class="solution-page">
    <section class="solution-hero trial-hero trial-visual-hero">
      <span class="solution-kicker">
        {{ t('plan_mx.trial_kicker', { plan: trialTierName, d: trialAccess.trialDays }) }}
      </span>
      <h1>{{ trialTierName }}</h1>
      <p class="solution-hero__lead">
        {{ t('plan_mx.trial_page_lead', { d: trialAccess.trialDays, plan: trialTierName }) }}
      </p>
      <p class="solution-hero__note">
        {{ t('plan_mx.trial_pro_only_note') }}
      </p>
      <div class="trial-hero__badge">
        <strong>{{ trialAccess.trialDays }}</strong>
        <span>{{ t('plan_mx.trial_days_unit') }}</span>
      </div>
    </section>

    <guest-access-panel v-if="isGuest" context="trial" compact />

    <section class="solution-section trial-layout">
      <article class="solution-card trial-includes">
        <span class="solution-kicker">
          {{ t('plan_mx.trial_included_title', { plan: trialTierName }) }}
        </span>
        <ul>
          <li v-for="(item, index) in trialIncludes" :key="item">
            <span>{{ String(index + 1).padStart(2, '0') }}</span>
            {{ item }}
          </li>
        </ul>
        <div class="trial-includes__links">
          <router-link class="solution-button" to="/solutions/qr-guide">
            {{ copy.trial.demo }}
          </router-link>
          <router-link class="solution-button" to="/solutions/plans">
            {{ copy.common.viewPlans }}
          </router-link>
        </div>
        <div class="solution-note">
          {{ copy.trial.dataNote }}
          <button type="button" @click="clearLocalTrials">
            {{ copy.trial.clear }}
          </button>
          <span v-if="clearMessage" class="trial-clear-message">
            {{ clearMessage }}
          </span>
        </div>
      </article>

      <article class="solution-card trial-form-card">
        <div v-if="trialBlocked" class="trial-blocked">
          <span class="solution-kicker">{{ t('plan_mx.trial_blocked_kicker') }}</span>
          <h2>{{ trialBlockedCopy.title }}</h2>
          <p>{{ trialBlockedCopy.desc }}</p>
          <div class="solution-actions">
            <router-link
              class="solution-button solution-button--primary"
              to='/solutions/plans'
            >
              {{ t('plan_mx.trial_blocked_view_plans') }}
            </router-link>
            <router-link
              class="solution-button"
              to='/'
            >
              {{ t('plan_mx.trial_blocked_back_home') }}
            </router-link>
          </div>
        </div>
        <div v-else-if="!submitted">
          <span class="solution-kicker">{{ copy.trial.formTitle }}</span>
          <h2>{{ copy.trial.formTitle }}</h2>
          <form class="solution-form" novalidate @submit.prevent="submit">
            <div class="solution-field">
              <label for="trial-company">{{ copy.trial.company }}</label>
              <input
                id="trial-company"
                v-model.trim="form.company"
                autocomplete="organization"
                :aria-invalid="Boolean(errors.company)"
                @blur="validateField('company')"
              />
              <span v-if="errors.company" class="solution-error">
                {{ errors.company }}
              </span>
            </div>

            <div class="solution-field">
              <label for="trial-contact">{{ copy.trial.contact }}</label>
              <input
                id="trial-contact"
                v-model.trim="form.contact"
                autocomplete="name"
                :aria-invalid="Boolean(errors.contact)"
                @blur="validateField('contact')"
              />
              <span v-if="errors.contact" class="solution-error">
                {{ errors.contact }}
              </span>
            </div>

            <div class="solution-field">
              <label for="trial-email">{{ copy.trial.email }}</label>
              <input
                id="trial-email"
                v-model.trim="form.email"
                type="email"
                autocomplete="email"
                :aria-invalid="Boolean(errors.email)"
                @blur="validateField('email')"
              />
              <span v-if="errors.email" class="solution-error">
                {{ errors.email }}
              </span>
            </div>

            <div class="solution-field">
              <label for="trial-phone">{{ copy.trial.phone }}</label>
              <input
                id="trial-phone"
                v-model.trim="form.phone"
                type="tel"
                autocomplete="tel"
              />
            </div>

            <div class="solution-field">
              <label for="trial-plan">{{ t('plan_mx.trial_plan_label') }}</label>
              <input
                id="trial-plan"
                :value="`${t(`plan_mx.${trialTier.nameKey}`)} · ${t('plan_mx.trial_days_label', { d: trialAccess.trialDays })}`"
                readonly
                aria-readonly="true"
              />
              <span class="solution-hint">
                {{ t('plan_mx.trial_pro_only_note') }}
              </span>
            </div>

            <div class="solution-field">
              <label for="trial-videos">{{ copy.trial.videos }}</label>
              <input
                id="trial-videos"
                v-model="form.videos"
                type="number"
                min="1"
                max="2000"
                :aria-invalid="Boolean(errors.videos)"
                @blur="validateField('videos')"
              />
              <span v-if="errors.videos" class="solution-error">
                {{ errors.videos }}
              </span>
            </div>

            <div class="solution-field solution-field--full">
              <label for="trial-use">{{ copy.trial.use }}</label>
              <select id="trial-use" v-model="form.use">
                <option
                  v-for="(option, index) in copy.trial.useOptions"
                  :key="option"
                  :value="String(index)"
                >
                  {{ option }}
                </option>
              </select>
            </div>

            <label class="solution-check solution-field--full">
              <input
                v-model="form.agree"
                type="checkbox"
                :aria-invalid="Boolean(errors.agree)"
                @change="validateField('agree')"
              />
              <span>{{ copy.trial.agree }}</span>
            </label>
            <span
              v-if="errors.agree"
              class="solution-error solution-field--full"
            >
              {{ errors.agree }}
            </span>

            <div class="solution-field solution-field--full trial-submit">
              <button
                class="solution-button solution-button--primary"
                type="submit"
                :disabled="submitting"
              >
                {{ submitting ? copy.trial.submitting : copy.trial.submit }}
              </button>
            </div>
          </form>
        </div>

        <div v-else class="solution-success">
          <span class="solution-card__index">✓</span>
          <h2>{{ copy.trial.successTitle }}</h2>
          <p>{{ copy.trial.successText }}</p>
          <div class="trial-request-code">
            <span>{{ copy.trial.requestCode }}</span>
            <strong>{{ submitted.requestRef }}</strong>
          </div>
          <div class="solution-actions">
            <router-link
              class="solution-button solution-button--primary"
              to="/register"
            >
              {{ copy.trial.createAccount }}
            </router-link>
            <button type="button" class="solution-button" @click="startAnother">
              {{ copy.trial.another }}
            </button>
          </div>
        </div>
      </article>
    </section>
  </main>
</template>

<script lang="ts" setup>
import { computed, reactive, ref } from 'vue';
import { useI18n } from '@/intl/i18n';
import { useRoute } from '@/hooks/use-router';
import { useUserInfoStore } from '@/store/user-info';
import { getTrialTier, resolveTrialAccess } from '@/utils/trial-access';
import { getStoredAuthToken } from '@/utils/auth-session';
import { formatPlanQuotaRows } from '@/constants/plan-mx';
import GuestAccessPanel from '@/components/guest-access-panel.vue';
import { useSolutionsCopy } from './solutions-copy';

const STORAGE_KEY = 'qrveo-trial-requests-v1';
const { t } = useI18n();
const copy = useSolutionsCopy();
const route = useRoute();
const userInfoStore = useUserInfoStore();
const isGuest = computed(() => !getStoredAuthToken());
const trialTier = getTrialTier();
const trialTierName = computed(() => t(`plan_mx.${trialTier.nameKey}`));
// 与套餐卡、套餐详情共用同一个生成函数，避免三处文案各写一份
const trialIncludes = computed(() => formatPlanQuotaRows(trialTier, t));
const trialAccess = computed(() =>
  resolveTrialAccess(userInfoStore.userInfo?.packageType)
);
const trialBlocked = computed(() => !trialAccess.value.allowed);
const trialBlockedCopy = computed(() => ({
  title: trialAccess.value.titleKey
    ? t(`plan_mx.${trialAccess.value.titleKey}`)
    : '',
  desc: trialAccess.value.descKey
    ? t(`plan_mx.${trialAccess.value.descKey}`)
    : '',
}));
const submitting = ref(false);
const clearMessage = ref('');
const submitted = ref<null | {
  requestRef: string;
  email: string;
}>(null);
const form = reactive({
  company: '',
  contact: '',
  email: '',
  phone: '',
  // 试用固定为专业版：忽略 URL 里传入的其它档位，避免绕过版本限制
  plan: String(trialTier.productId ?? ''),
  videos: '20',
  use: '0',
  agree: false
});
const errors = reactive<Record<string, string>>({
  company: '',
  contact: '',
  email: '',
  videos: '',
  agree: ''
});

function readRequests(): Array<Record<string, unknown>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function validateField(field: string) {
  errors[field] = '';
  if (field === 'company' && form.company.length < 2) {
    errors[field] = copy.value.trial.required;
  }
  if (field === 'contact' && form.contact.length < 2) {
    errors[field] = copy.value.trial.required;
  }
  if (field === 'email' && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(form.email)) {
    errors[field] = copy.value.trial.emailError;
  }
  if (
    field === 'videos' &&
    (!Number.isInteger(Number(form.videos)) ||
      Number(form.videos) < 1 ||
      Number(form.videos) > 2000)
  ) {
    errors[field] = copy.value.trial.videosError;
  }
  if (field === 'agree' && !form.agree) {
    errors[field] = copy.value.trial.agreeError;
  }
  return !errors[field];
}

function validateAll() {
  return ['company', 'contact', 'email', 'videos', 'agree']
    .map(validateField)
    .every(Boolean);
}

function createRequestRef() {
  const date = new Date();
  const datePart = [
    String(date.getFullYear()).slice(-2),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('');
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `QV-${datePart}-${random}`;
}

async function submit() {
  if (submitting.value) return;
  // 版本兜底：即使绕过入口与页面状态，也不写入试用申请
  if (!resolveTrialAccess(userInfoStore.userInfo?.packageType).allowed) {
    return;
  }
  if (!validateAll()) return;
  submitting.value = true;
  await new Promise((resolve) => window.setTimeout(resolve, 650));

  const email = form.email.toLowerCase();
  const duplicate = readRequests().some(
    (record) => String(record.email || '').toLowerCase() === email
  );
  if (duplicate) {
    errors.email = copy.value.trial.duplicate;
    submitting.value = false;
    return;
  }

  const record = {
    requestRef: createRequestRef(),
    createdAt: new Date().toISOString(),
    company: form.company,
    contact: form.contact,
    email,
    phone: form.phone,
    plan: String(trialTier.productId ?? form.plan ?? ''),
    trialTier: trialTier.id,
    trialDays: trialAccess.trialDays,
    videos: Number(form.videos),
    use: form.use
  };
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([...readRequests(), record])
    );
  } catch {
    // The confirmation remains visible even if storage is unavailable.
  }
  submitted.value = {
    requestRef: record.requestRef,
    email: record.email
  };
  submitting.value = false;
}

function startAnother() {
  submitted.value = null;
  Object.keys(errors).forEach((key) => {
    errors[key] = '';
  });
  form.company = '';
  form.contact = '';
  form.email = '';
  form.phone = '';
  form.videos = '20';
  form.agree = false;
}

function clearLocalTrials() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Clearing is best-effort in private browsing.
  }
  clearMessage.value = copy.value.trial.cleared;
  window.setTimeout(() => {
    clearMessage.value = '';
  }, 1800);
}
</script>

<style scoped lang="scss">
.trial-visual-hero {
  min-height: 340px;
  background:
    linear-gradient(
      90deg,
      rgb(255 255 255 / 97%) 0%,
      rgb(255 255 255 / 93%) 42%,
      rgb(255 255 255 / 62%) 68%,
      rgb(255 255 255 / 18%) 100%
    ),
    url('../../../public/images/trial-14-days-bg.jpg') 74% center / cover no-repeat;
}

.trial-visual-hero::after {
  display: none;
}

.trial-hero {
  padding-right: min(240px, 25%);
}

.trial-hero__badge {
  position: absolute;
  right: clamp(26px, 5vw, 60px);
  bottom: clamp(30px, 5vw, 60px);
  display: flex;
  width: 132px;
  height: 132px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  border: 1px solid rgb(15 118 110 / 17%);
  border-radius: 50%;
  background: rgb(255 255 255 / 74%);
  box-shadow: 0 20px 50px rgb(194 65 12 / 10%);
}

.trial-hero__badge strong {
  color: #0F766E;
  font-size: 48px;
  line-height: 1;
}

.trial-hero__badge span {
  margin-top: 6px;
  color: #64748B;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.15em;
}

.trial-layout {
  display: grid;
  grid-template-columns: minmax(280px, 0.75fr) minmax(0, 1.25fr);
  gap: 16px;
  align-items: start;
}

.trial-includes {
  position: sticky;
  top: 20px;
}

.trial-includes h2,
.trial-form-card h2 {
  margin: 12px 0 0;
  color: #172554;
  font-size: 27px;
  letter-spacing: -0.035em;
}

.trial-includes ul {
  display: grid;
  gap: 0;
  margin: 18px 0;
  padding: 0;
  list-style: none;
}

.trial-includes li {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 13px 0;
  border-bottom: 1px solid #E7F5F3;
  color: #475569;
  font-size: 12px;
  line-height: 1.6;
}

.trial-includes li > span {
  color: #0F766E;
  font-size: 9px;
  font-weight: 750;
}

.trial-includes__links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.trial-includes .solution-note button {
  display: block;
  margin-top: 8px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #0F766E;
  font: inherit;
  font-weight: 650;
  cursor: pointer;
}

.trial-clear-message {
  display: block;
  margin-top: 7px;
  color: #115E59;
}

.trial-blocked {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 8px 2px;
}

.trial-blocked h2 {
  margin: 0;
  color: #172554;
  font-size: 20px;
  font-weight: 720;
}

.trial-blocked p {
  margin: 0;
  max-width: 62ch;
  color: #64748B;
  font-size: 13.5px;
  line-height: 1.7;
}

.solution-hint {
  color: #64748B;
  font-size: 11.5px;
  line-height: 1.6;
}

.trial-form-card {
  padding: 30px;
}

.trial-form-card form {
  margin-top: 22px;
}

.trial-submit {
  align-items: flex-start;
}

.trial-submit .solution-button {
  width: 100%;
}

.trial-submit .solution-button:disabled {
  cursor: wait;
  opacity: 0.65;
}

.trial-request-code {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 20px;
  padding: 14px 16px;
  border: 1px dashed #14B8A6;
  border-radius: 12px;
  color: #475569;
  font-size: 12px;
}

.trial-request-code strong {
  color: #115E59;
  font-size: 18px;
}

@media (width <= 900px) {
  .trial-layout {
    grid-template-columns: 1fr;
  }

  .trial-includes {
    position: static;
  }
}

@media (width <= 640px) {
  .trial-visual-hero {
    min-height: 0;
    background:
      linear-gradient(
        90deg,
        rgb(255 255 255 / 96%),
        rgb(255 255 255 / 84%)
      ),
      url('../../../public/images/trial-14-days-bg.jpg') 72% center / cover no-repeat;
  }

  .trial-hero {
    padding-right: 20px;
  }

  .trial-hero__badge {
    position: relative;
    right: auto;
    bottom: auto;
    width: 104px;
    height: 104px;
    margin-top: 24px;
  }

  .trial-hero__badge strong {
    font-size: 38px;
  }

  .trial-form-card {
    padding: 20px;
  }
}
</style>
