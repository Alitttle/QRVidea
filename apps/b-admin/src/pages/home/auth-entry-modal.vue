<template>
  <transition name="auth-entry-modal">
    <div
      v-if="open"
      class="auth-entry-modal-root"
      @keydown.esc="closeModal"
    >
      <button
        type="button"
        class="auth-entry-modal__backdrop"
        :aria-label="t('auth_modal.close')"
        @click="closeModal"
      ></button>

      <aside
        ref="panel"
        class="auth-entry-modal__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-entry-modal-title"
        aria-describedby="auth-entry-modal-trial-note"
        tabindex="-1"
      >
        <header class="auth-entry-modal__header">
          <div>
            <span class="auth-entry-modal__eyebrow">
              {{ t('auth_modal.eyebrow') }}
            </span>
            <h2 id="auth-entry-modal-title">
              {{
                t(
                  mode === 'login'
                    ? 'auth_modal.login_title'
                    : 'auth_modal.register_title'
                )
              }}
            </h2>
            <p>
              {{
                t(
                  mode === 'login'
                    ? 'auth_modal.login_description'
                    : 'auth_modal.register_description'
                )
              }}
            </p>
          </div>
          <button
            ref="closeButton"
            type="button"
            class="auth-entry-modal__close"
            :aria-label="t('auth_modal.close')"
            @click="closeModal"
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <div class="auth-entry-modal__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'login' ? 'true' : 'false'"
            :class="{ 'is-active': mode === 'login' }"
            @click="switchMode('login')"
          >
            {{ t('common_nav.login') }}
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'register' ? 'true' : 'false'"
            :class="{ 'is-active': mode === 'register' }"
            @click="switchMode('register')"
          >
            {{ t('common_nav.register') }}
          </button>
        </div>

        <div class="auth-entry-modal__body">
          <template v-if="mode === 'login' && googleLoginEnabled">
            <button
              type="button"
              class="auth-entry-modal__google"
              :disabled="googleRedirecting"
              @click="handleGoogleLogin"
            >
              <svg
                class="auth-entry-modal__google-icon"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M21.6 12.23c0-.71-.06-1.4-.18-2.07H12v3.91h5.38a4.6 4.6 0 0 1-1.99 3.02v2.54h3.23c1.89-1.74 2.98-4.3 2.98-7.4Z"
                />
                <path
                  fill="#34A853"
                  d="M12 22c2.7 0 4.96-.9 6.62-2.37l-3.23-2.54c-.9.6-2.04.96-3.39.96-2.61 0-4.82-1.76-5.61-4.13H3.06v2.62A9.99 9.99 0 0 0 12 22Z"
                />
                <path
                  fill="#FBBC05"
                  d="M6.39 13.92A6 6 0 0 1 6.08 12c0-.67.11-1.32.31-1.92V7.46H3.06A10 10 0 0 0 2 12c0 1.61.38 3.14 1.06 4.54l3.33-2.62Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.95c1.47 0 2.79.5 3.82 1.5l2.87-2.87A9.62 9.62 0 0 0 12 2a9.99 9.99 0 0 0-8.94 5.46l3.33 2.62C7.18 7.71 9.39 5.95 12 5.95Z"
                />
              </svg>
              <span>
                {{
                  googleRedirecting
                    ? t('login_page.btn_google_redirecting')
                    : t('login_page.btn_google_login')
                }}
              </span>
            </button>
            <div class="auth-entry-modal__divider">
              <span>{{ t('login_page.login_or') }}</span>
            </div>
          </template>

          <form class="auth-entry-modal__form" @submit.prevent="submit">
            <label class="auth-entry-modal__field">
              <span>{{ t('auth_modal.email') }}</span>
              <input
                v-model="form.email"
                type="email"
                autocomplete="email"
                :placeholder="t('login_page.placeholder_email')"
                @input="clearError"
              />
            </label>

            <label
              v-if="mode === 'register' && emailVerificationRequired"
              class="auth-entry-modal__field"
            >
              <span>{{ t('auth_modal.email_code') }}</span>
              <span class="auth-entry-modal__code-row">
                <input
                  v-model="form.emailCode"
                  type="text"
                  inputmode="numeric"
                  :placeholder="t('login_page.placeholder_email_code')"
                  @input="clearError"
                />
                <button
                  type="button"
                  :disabled="codeSending || codeCountdown > 0"
                  @click="sendCode"
                >
                  {{
                    codeCountdown > 0
                      ? `${codeCountdown}s`
                      : codeSending
                        ? t('login_page.btn_sending_email_code')
                        : t('login_page.btn_send_email_code')
                  }}
                </button>
              </span>
            </label>

            <label class="auth-entry-modal__field">
              <span>{{ t('auth_modal.password') }}</span>
              <span class="auth-entry-modal__password">
                <input
                  v-model="form.password"
                  :type="showPassword ? 'text' : 'password'"
                  :autocomplete="
                    mode === 'login' ? 'current-password' : 'new-password'
                  "
                  :placeholder="t('login_page.placeholder_password')"
                  @input="clearError"
                />
                <button
                  type="button"
                  :aria-label="
                    t(
                      showPassword
                        ? 'auth_modal.hide_password'
                        : 'auth_modal.show_password'
                    )
                  "
                  @click="showPassword = !showPassword"
                >
                  {{ showPassword ? '◉' : '○' }}
                </button>
              </span>
            </label>

            <div v-if="loginCaptchaVisible" class="auth-entry-modal__field">
              <span id="auth-entry-login-captcha-label">{{ t('auth_modal.captcha_label') }}</span>
              <span class="auth-entry-modal__captcha-row">
                <input
                  v-model="captchaAnswer"
                  type="text"
                  maxlength="4"
                  autocomplete="off"
                  autocapitalize="characters"
                  spellcheck="false"
                  aria-labelledby="auth-entry-login-captcha-label"
                  :placeholder="t('auth_modal.captcha_placeholder')"
                  @input="clearError"
                />
                <button
                  type="button"
                  :disabled="captchaLoading || submitting"
                  :title="t('auth_modal.captcha_refresh')"
                  :aria-label="t('auth_modal.captcha_refresh')"
                  @click="refreshLoginCaptcha"
                >
                  <img v-if="captchaImage" :src="captchaImage" :alt="t('auth_modal.captcha_label')" />
                  <span v-else>{{ t(captchaLoading ? 'auth_modal.captcha_loading' : 'auth_modal.captcha_retry') }}</span>
                  <span aria-hidden="true">↻</span>
                </button>
              </span>
            </div>

            <label
              v-if="mode === 'register'"
              class="auth-entry-modal__field"
            >
              <span>{{ t('auth_modal.confirm_password') }}</span>
              <input
                v-model="form.confirmPassword"
                type="password"
                autocomplete="new-password"
                :placeholder="t('login_page.placeholder_confirm_password')"
                @input="clearError"
              />
            </label>

            <label
              v-if="mode === 'register'"
              class="auth-entry-modal__field"
            >
              <span>{{ t('auth_modal.name') }}</span>
              <input
                v-model="form.name"
                type="text"
                autocomplete="name"
                :placeholder="t('login_page.placeholder_nickname')"
              />
            </label>

            <p
              v-if="errorText"
              class="auth-entry-modal__error"
              role="alert"
            >
              {{ errorText }}
            </p>

            <button
              class="auth-entry-modal__submit"
              type="submit"
              :disabled="submitting"
            >
              {{
                submitting
                  ? t('auth_modal.submitting')
                  : t(
                      mode === 'login'
                        ? 'auth_modal.login_action'
                        : 'auth_modal.register_action'
                    )
              }}
            </button>
          </form>

          <p>
            <a :href="`${BRAND_SITE_URL.replace(/\/$/, '')}/privacy`" target="_blank" rel="noopener noreferrer">{{ t('login_page.legal_privacy') }}</a>
            ·
            <a :href="`${BRAND_SITE_URL.replace(/\/$/, '')}/terms`" target="_blank" rel="noopener noreferrer">{{ t('login_page.legal_terms') }}</a>
          </p>

          <button
            type="button"
            class="auth-entry-modal__mode-switch"
            @click="switchMode(mode === 'login' ? 'register' : 'login')"
          >
            {{
              t(
                mode === 'login'
                  ? 'auth_modal.switch_to_register'
                  : 'auth_modal.switch_to_login'
              )
            }}
          </button>
        </div>

        <footer class="auth-entry-modal__trial">
          <span class="auth-entry-modal__trial-icon" aria-hidden="true">i</span>
          <div>
            <strong>{{ t('auth_modal.trial_title') }}</strong>
            <p id="auth-entry-modal-trial-note">
              {{ t('auth_modal.trial_note') }}
            </p>
          </div>
          <button
            type="button"
            :disabled="trialStarting"
            @click="startNoRegistrationTrial"
          >
            {{
              trialStarting
                ? t('auth_modal.submitting')
                : t('auth_modal.close_start_trial')
            }}
          </button>
        </footer>
      </aside>
    </div>
  </transition>
</template>

<script lang="ts" setup>
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch
} from 'vue';
import { storeToRefs } from 'pinia';
import {
  getLoginCaptcha,
  login,
  registerByEmail,
  sendEmailCode,
  startTrialSession,
  startGoogleLogin
} from '@/apis/auth';
import { useRouter } from '@/hooks/use-router';
import { useI18n } from '@/intl/i18n';
import { isValidNewPassword } from '@/utils/password-policy';
import { BRAND_SITE_URL } from '@/constants/brand';
import { useDeployInfoStore } from '@/store/deploy-info';
import { useUserInfoStore } from '@/store/user-info';
import {
  getStoredAuthToken,
  hasAuthSessionExpired
} from '@/utils/auth-session';
import { isValidEmail } from '@/utils/auth-form';
import { formatRequestErrorMessage } from '@/request/plugin/format-request-error-message';
import { buildGoogleRedirectUrl } from '@/utils/oauth-callback';
import {
  AUTH_ENTRY_EVENT,
  type AuthEntryEventDetail,
  type AuthEntryMode
} from '@/utils/auth-entry';

type AuthMode = AuthEntryMode;

const router = useRouter();
const { t } = useI18n();
const deployInfoStore = useDeployInfoStore();
const userInfoStore = useUserInfoStore();
const { googleLoginEnabled } = storeToRefs(deployInfoStore);
const emailVerificationRequired = computed(
  () => deployInfoStore.emailVerificationRequired === true
);

const panel = ref<HTMLElement | null>(null);
const closeButton = ref<HTMLButtonElement | null>(null);
const open = ref(false);
const mode = ref<AuthMode>('login');
const submitting = ref(false);
const trialStarting = ref(false);
const googleRedirecting = ref(false);
const showPassword = ref(false);
const errorText = ref('');
const eventReturnTo = ref('');
// 区分弹窗由用户点击登录/注册打开，还是由 URL 入口参数自动打开。
const openedByUser = ref(false);
const codeSending = ref(false);
const codeCountdown = ref(0);
const loginCaptchaVisible = computed(() => mode.value === 'login');
const captchaId = ref('');
const captchaImage = ref('');
const captchaAnswer = ref('');
const captchaLoading = ref(false);
let captchaRequest = 0;
let countdownTimer: ReturnType<typeof setInterval> | null = null;

const form = reactive({
  email: '',
  password: '',
  confirmPassword: '',
  name: '',
  emailCode: ''
});

function readEntryParam(name: string): string {
  return String(
    router.currentRoute.query[name] ||
      new URLSearchParams(window.location.search).get(name) ||
      ''
  );
}

// 手机端（<=760px，与弹窗样式断点一致）禁止自动弹出登录弹窗。
const MOBILE_VIEWPORT_QUERY = '(max-width: 760px)';
let mobileMediaQuery: MediaQueryList | null = null;

function isMobileViewport(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(MOBILE_VIEWPORT_QUERY).matches
  );
}

// 桌面自动弹出的弹窗在缩到手机宽度时收起；用户主动点击打开的弹窗不受影响。
function handleViewportChange(event: MediaQueryListEvent) {
  if (event.matches && open.value && !openedByUser.value) {
    open.value = false;
    if (hasQueryEntry.value) cleanEntryQuery();
  }
}

const isSiteAEntry = computed(() => readEntryParam('from') === 'site-a');
const hasQueryEntry = computed(
  () => isSiteAEntry.value || Boolean(readEntryParam('auth'))
);
const normalizeReturnTo = (target: string): string => {
  const value = target.trim();
  return value.startsWith('/') && !value.startsWith('//') ? value : '';
};
const returnTo = computed(() => {
  return eventReturnTo.value || normalizeReturnTo(readEntryParam('returnTo'));
});

function readEntryMode(): AuthMode {
  const requested = readEntryIntent();
  return requested === 'register' ? 'register' : 'login';
}

function readEntryIntent(): string {
  return (readEntryParam('auth') || 'login').toLowerCase();
}

function clearError() {
  errorText.value = '';
}

function handleGoogleLogin() {
  if (googleRedirecting.value) {
    return;
  }
  if (!googleLoginEnabled.value) {
    errorText.value = t('login_page.toast_google_unavailable');
    return;
  }
  try {
    googleRedirecting.value = true;
    startGoogleLogin(buildGoogleRedirectUrl());
  } catch (error) {
    googleRedirecting.value = false;
    errorText.value = formatRequestErrorMessage(
      error,
      t('login_page.toast_google_unavailable')
    );
  }
}

function cleanEntryQuery() {
  const url = new URL(window.location.href);
  url.searchParams.delete('auth');
  url.searchParams.delete('from');
  url.searchParams.delete('returnTo');
  const hashQueryIndex = url.hash.indexOf('?');
  if (hashQueryIndex >= 0) {
    const route = url.hash.slice(0, hashQueryIndex);
    const hashQuery = new URLSearchParams(
      url.hash.slice(hashQueryIndex + 1)
    );
    hashQuery.delete('auth');
    hashQuery.delete('from');
    hashQuery.delete('returnTo');
    const remaining = hashQuery.toString();
    url.hash = remaining ? `${route}?${remaining}` : route;
  }
  window.history.replaceState(
    window.history.state,
    '',
    `${url.pathname}${url.search}${url.hash}`
  );
}

function closeModal() {
  const wasSiteAEntry = isSiteAEntry.value;
  open.value = false;
  eventReturnTo.value = '';
  openedByUser.value = false;
  if (hasQueryEntry.value) {
    cleanEntryQuery();
  }
  if (wasSiteAEntry) {
    window.sessionStorage.setItem('qrveo-site-a-trial-ready', '1');
  }
}

async function startNoRegistrationTrial() {
  if (trialStarting.value) return;
  trialStarting.value = true;
  errorText.value = '';
  try {
    await startTrialSession();
    userInfoStore.clearUserInfo();
    await enterWorkspace();
  } catch (error) {
    errorText.value = formatRequestErrorMessage(
      error,
      t('login_page.toast_login_fail')
    );
  } finally {
    trialStarting.value = false;
  }
}

function switchMode(nextMode: AuthMode) {
  mode.value = nextMode;
  errorText.value = '';
  showPassword.value = false;
}

function startCountdown() {
  codeCountdown.value = 60;
  if (countdownTimer) clearInterval(countdownTimer);
  countdownTimer = setInterval(() => {
    codeCountdown.value -= 1;
    if (codeCountdown.value > 0) return;
    codeCountdown.value = 0;
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = null;
  }, 1000);
}

async function sendCode() {
  const email = form.email.trim();
  if (!email) {
    errorText.value = t('login_page.toast_email_required_for_code');
    return;
  }
  if (!isValidEmail(email)) {
    errorText.value = t('login_page.toast_email_invalid');
    return;
  }
  codeSending.value = true;
  errorText.value = '';
  try {
    await sendEmailCode({ email });
    startCountdown();
  } catch (error) {
    errorText.value = formatRequestErrorMessage(
      error,
      t('login_page.toast_email_code_send_fail')
    );
  } finally {
    codeSending.value = false;
  }
}

async function enterWorkspace() {
  const target = returnTo.value || '/secure/dashboard';
  closeModal();
  if (router.currentRoute.fullPath !== target) await router.push(target);
}

async function refreshLoginCaptcha() {
  const requestId = ++captchaRequest;
  captchaId.value = '';
  captchaImage.value = '';
  captchaAnswer.value = '';
  if (!open.value || !loginCaptchaVisible.value) {
    captchaLoading.value = false;
    return;
  }
  captchaLoading.value = true;
  try {
    const challenge = await getLoginCaptcha();
    if (requestId !== captchaRequest || !challenge.captchaId || !challenge.imgBase64) return;
    captchaId.value = challenge.captchaId;
    captchaImage.value = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(challenge.imgBase64);
  } catch {
    // The button remains available to retry when loading fails.
  } finally {
    if (requestId === captchaRequest) captchaLoading.value = false;
  }
}

async function submitLogin() {
  const email = form.email.trim();
  if (!email || !form.password) {
    errorText.value = t('login_page.toast_email_password_required');
    return;
  }
  if (!isValidEmail(email)) {
    errorText.value = t('login_page.toast_email_invalid');
    return;
  }
  const answer = captchaAnswer.value.trim();
  if (!captchaId.value) {
    errorText.value = t('auth_modal.captcha_unavailable');
    return;
  }
  if (!/^[a-z0-9]{4}$/i.test(answer)) {
    errorText.value = t('auth_modal.captcha_required');
    return;
  }
  try {
    await login({ email, password: form.password, captchaId: captchaId.value, captchaAnswer: answer });
  } catch (error) {
    void refreshLoginCaptcha();
    throw error;
  }
  if (!getStoredAuthToken()) {
    throw new Error(t('login_page.toast_login_session_missing'));
  }
  userInfoStore.clearUserInfo();
  await enterWorkspace();
}

async function submitRegister() {
  const email = form.email.trim();
  if (!email || !form.password) {
    errorText.value = t('login_page.toast_email_password_required');
    return;
  }
  if (!isValidEmail(email)) {
    errorText.value = t('login_page.toast_email_invalid');
    return;
  }
  if (emailVerificationRequired.value && !form.emailCode.trim()) {
    errorText.value = t('login_page.toast_email_code_required');
    return;
  }
  if (!isValidNewPassword(form.password)) {
    errorText.value = t('login_page.toast_password_length');
    return;
  }
  if (form.password !== form.confirmPassword) {
    errorText.value = t('login_page.toast_password_mismatch');
    return;
  }

  await registerByEmail({
    email,
    code: form.emailCode.trim(),
    password: form.password,
    name: form.name.trim() || undefined
  });
  if (!getStoredAuthToken()) {
    form.password = '';
    form.confirmPassword = '';
    switchMode('login');
    errorText.value = t('login_page.toast_register_need_login');
    return;
  }
  userInfoStore.clearUserInfo();
  await enterWorkspace();
}

async function submit() {
  if (submitting.value) return;
  submitting.value = true;
  errorText.value = '';
  try {
    if (mode.value === 'login') {
      await submitLogin();
    } else {
      await submitRegister();
    }
  } catch (error) {
    errorText.value = formatRequestErrorMessage(
      error,
      t(
        mode.value === 'login'
          ? 'login_page.toast_login_fail'
          : 'login_page.toast_register_fail'
      )
    );
  } finally {
    submitting.value = false;
  }
}

watch([open, loginCaptchaVisible], () => { void refreshLoginCaptcha(); });

watch(open, async (isOpen) => {
  if (!isOpen) return;
  await nextTick();
  closeButton.value?.focus();
});

async function ensureDeployInfo() {
  if (!deployInfoStore.loaded) {
    await deployInfoStore.fetchDeployInfo().catch(() => undefined);
  }
}

async function openAuthFromEvent(event: Event) {
  const detail = (event as CustomEvent<AuthEntryEventDetail>).detail;
  errorText.value = '';
  eventReturnTo.value = normalizeReturnTo(detail?.returnTo || '');
  mode.value = detail?.mode === 'register' ? 'register' : 'login';
  // 用户主动点击登录/注册入口：手机端同样允许弹出。
  openedByUser.value = true;
  open.value = true;
  await ensureDeployInfo();
}

async function handleAuthEntry() {
  if (!hasQueryEntry.value) return;
  const hasActiveSession =
    Boolean(getStoredAuthToken()) && !hasAuthSessionExpired();
  if (hasActiveSession) {
    open.value = false;
    openedByUser.value = false;
    cleanEntryQuery();
    if (router.currentRoute.path !== '/secure/dashboard') {
      await router.replace('/secure/dashboard');
    }
    return;
  }
  // 手机端禁止因 URL 入口参数（网站跳转等）自动弹出登录弹窗；
  // 桌面端保持原有自动弹出行为不变。用户点击登录/注册按钮不受此限制。
  if (isMobileViewport() && !openedByUser.value) {
    open.value = false;
    cleanEntryQuery();
    return;
  }
  mode.value = readEntryMode();
  open.value = true;
  await ensureDeployInfo();
}

watch(
  () => [
    router.currentRoute.fullPath,
    new URLSearchParams(window.location.search).get('from'),
    new URLSearchParams(window.location.search).get('auth'),
    new URLSearchParams(window.location.search).get('returnTo')
  ],
  () => {
    void handleAuthEntry();
  }
);

onMounted(() => {
  window.addEventListener(AUTH_ENTRY_EVENT, openAuthFromEvent);
  if (typeof window.matchMedia === 'function') {
    mobileMediaQuery = window.matchMedia(MOBILE_VIEWPORT_QUERY);
    mobileMediaQuery.addEventListener('change', handleViewportChange);
  }
  void handleAuthEntry();
});

onBeforeUnmount(() => {
  window.removeEventListener(AUTH_ENTRY_EVENT, openAuthFromEvent);
  mobileMediaQuery?.removeEventListener('change', handleViewportChange);
  if (countdownTimer) clearInterval(countdownTimer);
});
</script>

<style scoped lang="scss">
.auth-entry-modal-root {
  position: fixed;
  z-index: 360;
  inset: 0;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  padding: clamp(16px, 5vh, 48px) 24px 24px;
  box-sizing: border-box;
}

.auth-entry-modal__backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: rgb(15 23 42 / 22%);
  backdrop-filter: blur(3px);
}

.auth-entry-modal__panel {
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(410px, calc(100vw - 48px));
  max-height: 100%;
  overflow: hidden;
  border: 1px solid rgb(153 246 228 / 72%);
  border-radius: 24px;
  background:
    radial-gradient(circle at 100% 0%, rgb(20 184 166 / 13%), transparent 31%),
    #FFFFFF;
  box-shadow:
    0 30px 90px rgb(15 23 42 / 22%),
    0 8px 24px rgb(15 118 110 / 10%);
  outline: none;
}

.auth-entry-modal__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding: 16px 24px 12px;
  border-bottom: 1px solid #E7F5F3;
}

.auth-entry-modal__header > div {
  min-width: 0;
}

.auth-entry-modal__eyebrow {
  display: block;
  margin-bottom: 5px;
  color: #0F766E;
  font-size: 9px;
  font-weight: 760;
  letter-spacing: 0.14em;
}

.auth-entry-modal__header h2 {
  margin: 0;
  color: #172554;
  font-size: 25px;
  font-weight: 740;
  letter-spacing: -0.035em;
  line-height: 1.25;
}

.auth-entry-modal__header p {
  margin: 5px 0 0;
  color: #64748B;
  font-size: 12px;
  line-height: 1.65;
}

.auth-entry-modal__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid #DCEBE7;
  border-radius: 11px;
  background: rgb(255 255 255 / 86%);
  color: #475569;
  font-family: inherit;
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
}

.auth-entry-modal__close:hover {
  border-color: #99F6E4;
  background: #F0FDFA;
  color: #0F766E;
}

.auth-entry-modal__tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  margin: 10px 24px 0;
  padding: 4px;
  border-radius: 12px;
  background: #F1F7F5;
}

.auth-entry-modal__tabs button {
  min-height: 34px;
  padding: 0 12px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #64748B;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 620;
  cursor: pointer;
}

.auth-entry-modal__tabs button.is-active {
  background: #FFFFFF;
  box-shadow: 0 3px 10px rgb(15 118 110 / 9%);
  color: #0F766E;
}

.auth-entry-modal__body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 12px 24px 14px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgb(15 118 110 / 20%) transparent;
  overscroll-behavior: contain;
}

.auth-entry-modal__google {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  width: 100%;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid #dcebe7;
  border-radius: 11px;
  background: #ffffff;
  box-shadow: 0 1px 2px rgb(15 23 42 / 4%);
  color: #334155;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 650;
  cursor: pointer;
  transition:
    border-color 150ms ease,
    background 150ms ease,
    box-shadow 150ms ease;
}

.auth-entry-modal__google:hover:not(:disabled) {
  border-color: #99f6e4;
  background: #f8fffd;
  box-shadow: 0 4px 11px rgb(15 118 110 / 8%);
}

.auth-entry-modal__google:disabled {
  cursor: wait;
  opacity: 0.7;
}

.auth-entry-modal__google-icon {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
}

.auth-entry-modal__divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 8px 0;
  color: #94a3b8;
  font-size: 10.5px;
  line-height: 1;
}

.auth-entry-modal__divider::before,
.auth-entry-modal__divider::after {
  flex: 1;
  height: 1px;
  background: #e7f5f3;
  content: '';
}

.auth-entry-modal__form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.auth-entry-modal__field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.auth-entry-modal__field > span:first-child {
  color: #334155;
  font-size: 11px;
  font-weight: 650;
}

.auth-entry-modal__field input {
  width: 100%;
  height: 44px;
  padding: 0 13px;
  border: 1px solid #DCEBE7;
  border-radius: 11px;
  background: #F8FAFC;
  color: #172554;
  font-family: inherit;
  font-size: 13px;
  outline: none;
  transition:
    border-color 150ms ease,
    background 150ms ease,
    box-shadow 150ms ease;
}

.auth-entry-modal__field input:focus {
  border-color: #14B8A6;
  background: #FFFFFF;
  box-shadow: 0 0 0 3px rgb(15 118 110 / 9%);
}

.auth-entry-modal__field input::placeholder {
  color: #94A3B8;
}

.auth-entry-modal__code-row,
.auth-entry-modal__password {
  display: flex;
  gap: 7px;
}

.auth-entry-modal__captcha-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(94px, 35%);
  gap: 7px;
}

.auth-entry-modal__captcha-row input {
  min-width: 0;
  box-sizing: border-box;
}

.auth-entry-modal__captcha-row button {
  min-width: 0;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0 6px;
  border: 1px solid #DCEBE7;
  border-radius: 11px;
  background: #F8FCFB;
  color: #0F766E;
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.auth-entry-modal__captcha-row button:hover:not(:disabled) {
  background: #ECF8F4;
  border-color: #99D2C8;
}

.auth-entry-modal__captcha-row button:disabled { cursor: wait; }

.auth-entry-modal__captcha-row img {
  width: 100%;
  min-width: 0;
  height: 40px;
  object-fit: contain;
}

.auth-entry-modal__captcha-row button > span[aria-hidden] {
  font-size: 17px;
}

.auth-entry-modal__code-row button {
  flex: 0 0 104px;
  border: 1px solid #99F6E4;
  border-radius: 11px;
  background: #F0FDFA;
  color: #0F766E;
  font-family: inherit;
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
}

.auth-entry-modal__code-row button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.auth-entry-modal__password {
  position: relative;
}

.auth-entry-modal__password input {
  padding-right: 44px;
}

.auth-entry-modal__password button {
  position: absolute;
  top: 50%;
  right: 7px;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #64748B;
  font-size: 17px;
  cursor: pointer;
  transform: translateY(-50%);
}

.auth-entry-modal__error {
  margin: 0;
  padding: 9px 11px;
  border: 1px solid #FED7AA;
  border-radius: 9px;
  background: #FFF7ED;
  color: #C2410C;
  font-size: 11px;
  line-height: 1.55;
}

.auth-entry-modal__submit {
  min-height: 46px;
  margin-top: 2px;
  border: 0;
  border-radius: 11px;
  background: #0F766E;
  box-shadow: 0 10px 22px rgb(15 118 110 / 18%);
  color: #FFFFFF;
  font-family: inherit;
  font-size: 13px;
  font-weight: 680;
  cursor: pointer;
}

.auth-entry-modal__submit:hover:not(:disabled) {
  background: #115E59;
}

.auth-entry-modal__submit:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.auth-entry-modal__mode-switch {
  display: block;
  margin: 12px auto 0;
  padding: 5px 8px;
  border: 0;
  background: transparent;
  color: #0F766E;
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.auth-entry-modal__trial {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 6px 10px;
  padding: 10px 24px 12px;
  border-top: 1px solid #DCEBE7;
  background: #F0FDFA;
}

.auth-entry-modal__trial-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #CCFBF1;
  color: #0F766E;
  font-size: 12px;
  font-weight: 800;
}

.auth-entry-modal__trial strong {
  display: block;
  color: #115E59;
  font-size: 11px;
  font-weight: 720;
}

.auth-entry-modal__trial p {
  margin: 4px 0 0;
  color: #527A73;
  font-size: 10.5px;
  line-height: 1.65;
}

.auth-entry-modal__trial button {
  grid-column: 2;
  justify-self: start;
  min-height: 30px;
  padding: 0 9px;
  border: 1px solid #99F6E4;
  border-radius: 8px;
  background: #FFFFFF;
  color: #0F766E;
  font-family: inherit;
  font-size: 10.5px;
  font-weight: 650;
  cursor: pointer;
}

.auth-entry-modal__close:focus-visible,
.auth-entry-modal__tabs button:focus-visible,
.auth-entry-modal__google:focus-visible,
.auth-entry-modal__field input:focus-visible,
.auth-entry-modal__code-row button:focus-visible,
.auth-entry-modal__captcha-row button:focus-visible,
.auth-entry-modal__password button:focus-visible,
.auth-entry-modal__submit:focus-visible,
.auth-entry-modal__mode-switch:focus-visible,
.auth-entry-modal__trial button:focus-visible {
  outline: 2px solid #0F766E;
  outline-offset: 2px;
}

.auth-entry-modal-enter-active,
.auth-entry-modal-leave-active {
  transition: opacity 180ms ease;
}

.auth-entry-modal-enter-active .auth-entry-modal__panel,
.auth-entry-modal-leave-active .auth-entry-modal__panel {
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.auth-entry-modal-enter,
.auth-entry-modal-leave-to {
  opacity: 0;
}

.auth-entry-modal-enter .auth-entry-modal__panel,
.auth-entry-modal-leave-to .auth-entry-modal__panel {
  transform: translateX(26px) scale(0.985);
}

@media (width <= 900px) {
  .auth-entry-modal-root {
    padding-right: 16px;
    padding-left: 16px;
  }

  .auth-entry-modal__panel {
    width: min(390px, calc(100vw - 32px));
  }
}

@media (width <= 760px) {
  .auth-entry-modal-root {
    align-items: flex-end;
    justify-content: center;
    padding: 10px;
  }

  .auth-entry-modal__panel {
    width: 100%;
    max-height: calc(100dvh - 20px);
    border-radius: 20px;
  }

  .auth-entry-modal__header {
    padding: 12px 18px 10px;
  }

  .auth-entry-modal__header h2 {
    font-size: 22px;
  }

  .auth-entry-modal__tabs {
    margin-right: 18px;
    margin-left: 18px;
  }

  .auth-entry-modal__body {
    padding: 10px 18px 12px;
  }

  .auth-entry-modal__trial {
    padding: 8px 18px 10px;
  }

  .auth-entry-modal-enter .auth-entry-modal__panel,
  .auth-entry-modal-leave-to .auth-entry-modal__panel {
    transform: translateY(24px);
  }
}

@media (height <= 700px) {
  .auth-entry-modal-root {
    padding-top: 10px;
    padding-bottom: 10px;
  }

  .auth-entry-modal__header {
    padding-block: 12px 8px;
  }

  .auth-entry-modal__body {
    padding-block: 8px 12px;
  }

  .auth-entry-modal__trial {
    padding-block: 6px 8px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .auth-entry-modal-root,
  .auth-entry-modal__panel,
  .auth-entry-modal__field input {
    transition: none;
  }
}
</style>
