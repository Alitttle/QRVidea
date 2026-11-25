<template>
  <div
    v-if="!initialLoading"
    :class="['g-layout p-pc-page', { 'only-card-page': onlyCard }]"
  >
    <!-- 登录页面内容 -->
    <!-- 头部 -->
    <div v-if="!onlyCard" class="c-header">
      <div class="c-header__logo">
        <a
          class="c-header__official-back"
          :href="BRAND_SITE_URL"
          :aria-label="t('login_page.back_official')"
        >
          <img :src="BRAND_LOGO_URL" :alt="BRAND_NAME" />
          <span aria-hidden="true">←</span>
          <span class="c-header__back-label">{{ t('login_page.back_official') }}</span>
        </a>
      </div>
      <div class="c-header__actions">
        <router-link
          class="c-header__home"
          to="/"
          :aria-label="t('common_nav.back_home')"
        >
          <span class="c-header__home-icon" aria-hidden="true">←</span>
          <span>{{ t('common_nav.back_home') }}</span>
        </router-link>
        <ul class="c-header__nav">
          <li class="c-header__nav-lang">
            <plv-dropdown trigger="click">
              <span class="c-header__nav-lang-trigger">
                {{ currentLangLabel }}
              </span>
              <plv-dropdown-menu slot="dropdown">
                <plv-dropdown-item
                  v-for="(item, index) in languageOptions"
                  :key="`login-lang-${index}`"
                  @click="onPickLanguage(item.value)"
                >
                  <span
                    class="c-header__nav-lang-option"
                    :class="{
                      'c-header__nav-lang-option--current':
                        item.value === currentLanguage
                    }"
                  >
                    {{ item.label }}
                  </span>
                </plv-dropdown-item>
              </plv-dropdown-menu>
            </plv-dropdown>
          </li>
        </ul>
      </div>
    </div>

    <!-- 主要内容区域 -->
    <div class="c-main-container">
      <div class="c-main">
        <aside v-if="!onlyCard" class="c-main__left">
          <div class="c-main__left-glow" aria-hidden="true"></div>
          <div class="c-main__left-content">
            <span class="c-main__kicker">QRVidea · {{ t('common_nav.workspace') }}</span>
            <h1 class="c-main__headline">
              <span>{{ t('home_page.hero_title') }}</span>
            </h1>
            <p class="c-main__description">
              {{ t('home_page.hero_description') }}
            </p>

            <div class="c-main__flow" aria-hidden="true">
              <div class="c-main__flow-item">
                <span class="c-main__flow-index">01</span>
                <div>
                  <strong>{{ t('home_page.signal_content') }}</strong>
                  <small>{{ t('login_page.flow_content') }}</small>
                </div>
              </div>
              <div class="c-main__flow-item">
                <span class="c-main__flow-index">02</span>
                <div>
                  <strong>{{ t('home_page.signal_audience') }}</strong>
                  <small>{{ t('login_page.flow_share') }}</small>
                </div>
              </div>
              <div class="c-main__flow-item">
                <span class="c-main__flow-index">03</span>
                <div>
                  <strong>{{ t('home_page.signal_insight') }}</strong>
                  <small>{{ t('login_page.flow_data') }}</small>
                </div>
              </div>
            </div>

            <div class="c-main__trust">
              <span>
                <i class="is-blue"></i>
                {{ t('login_page.pillar_content') }}
              </span>
              <span>
                <i class="is-violet"></i>
                {{ t('login_page.pillar_audience') }}
              </span>
              <span>
                <i class="is-green"></i>
                {{ t('login_page.pillar_data') }}
              </span>
            </div>
          </div>
        </aside>

        <!-- 右侧登录区域 -->
        <div class="c-main__right">
          <div v-if="onlyCard" class="c-login__lang-only-card">
            <plv-dropdown trigger="click">
              <span class="c-login__lang-only-card-trigger">
                {{ currentLangLabel }}
              </span>
              <plv-dropdown-menu slot="dropdown">
                <plv-dropdown-item
                  v-for="(item, index) in languageOptions"
                  :key="`login-only-card-lang-${index}`"
                  @click="onPickLanguage(item.value)"
                >
                  <span
                    class="c-login__lang-only-card-option"
                    :class="{
                      'c-login__lang-only-card-option--current':
                        item.value === currentLanguage
                    }"
                  >
                    {{ item.label }}
                  </span>
                </plv-dropdown-item>
              </plv-dropdown-menu>
            </plv-dropdown>
          </div>

          <!-- 登录表单 -->
          <div
            class="c-login"
            :class="{ 'account-list': accountList, form: form, email: email }"
          >
            <div class="c-login__main">
              <div
                v-if="sessionExpiredNotice"
                class="c-login__session-notice"
                role="alert"
              >
                {{ t('login_page.toast_session_expired') }}
              </div>
              <span class="c-login__eyebrow">
                {{ isLogin ? t('common_nav.login') : t('common_nav.register') }}
              </span>
              <h4 v-if="isLogin" class="c-login__title">
                {{ t('login_page.title_login', { brand: BRAND_NAME }) }}
              </h4>
              <h4 v-if="!isLogin" class="c-login__title">
                {{ t('login_page.title_register', { brand: BRAND_NAME }) }}
              </h4>

              <template v-if="isLogin && googleLoginEnabled">
                <button
                  type="button"
                  class="c-login__google"
                  :disabled="googleRedirecting"
                  @click="handleGoogleLogin"
                >
                  <svg
                    class="c-login__google-icon"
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
                <div class="c-login__divider">
                  <span>{{ t('login_page.login_or') }}</span>
                </div>
              </template>

              <!-- 账号密码登录表单 -->
              <form v-if="isLogin" class="el-form">
                <div class="el-form-item is-success is-required">
                  <div class="el-form-item__content">
                    <div class="g-login-input el-input">
                      <input
                        id="input-account"
                        v-model="loginData.email"
                        type="text"
                        autocomplete="off"
                        :placeholder="t('login_page.placeholder_email')"
                        class="el-input__inner"
                      />
                    </div>
                  </div>
                </div>
                <div class="el-form-item is-success is-required">
                  <div class="el-form-item__content">
                    <div class="g-login-input el-input el-input--suffix">
                      <input
                        id="input-account-password"
                        v-model="loginData.password"
                        :type="showLoginPassword ? 'text' : 'password'"
                        autocomplete="off"
                        :placeholder="t('login_page.placeholder_password')"
                        class="el-input__inner"
                      />
                      <span class="el-input__suffix">
                        <span class="el-input__suffix-inner">
                          <button
                            type="button"
                            class="el-input__password-toggle"
                            @click.prevent="toggleLoginPassword"
                          >
                            <i
                              class="el-input__icon el-icon-view"
                              :class="{ 'is-visible': showLoginPassword }"
                            ></i>
                          </button>
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
                <div class="el-form-item is-required qrvidea-login-captcha">
                  <label for="input-login-captcha">{{ t('auth_modal.captcha_label') }}</label>
                  <div class="el-form-item__content">
                    <input
                      id="input-login-captcha"
                      v-model="loginCaptchaAnswer"
                      autocomplete="off"
                      maxlength="4"
                      :placeholder="t('auth_modal.captcha_placeholder')"
                      class="el-input__inner"
                    />
                    <button
                      type="button"
                      :aria-label="t('auth_modal.captcha_refresh')"
                      :disabled="loginCaptchaLoading || isLoading"
                      @click="refreshLoginCaptcha"
                    >
                      <img v-if="loginCaptchaImage" :src="loginCaptchaImage" :alt="t('auth_modal.captcha_label')" width="105" height="42" />
                      <span v-else>{{ t(loginCaptchaLoading ? 'auth_modal.captcha_loading' : 'auth_modal.captcha_retry') }}</span>
                    </button>
                  </div>
                </div>
              </form>

              <!-- 邮箱注册表单 -->
              <form v-if="!isLogin" class="el-form">
                <div class="el-form-item is-success is-required">
                  <div class="el-form-item__content">
                    <div class="g-login-input el-input">
                      <input
                        v-model="registerData.email"
                        type="email"
                        autocomplete="email"
                        :placeholder="t('login_page.placeholder_email')"
                        class="el-input__inner"
                      />
                    </div>
                  </div>
                </div>
                <div
                  v-if="emailVerificationRequired"
                  class="el-form-item is-success is-required"
                >
                  <div class="el-form-item__content">
                    <div class="email-code-container">
                      <input
                        v-model="registerData.emailCode"
                        type="text"
                        :placeholder="t('login_page.placeholder_email_code')"
                        class="email-code-input"
                      />
                      <button
                        type="button"
                        class="email-code-button"
                        :disabled="emailCodeSending || emailCodeCountdown > 0"
                        @click="handleSendEmailCode"
                      >
                        {{
                          emailCodeCountdown > 0
                            ? `${emailCodeCountdown}s`
                            : emailCodeSending
                              ? t('login_page.btn_sending_email_code')
                              : t('login_page.btn_send_email_code')
                        }}
                      </button>
                    </div>
                  </div>
                </div>
                <div class="el-form-item is-success is-required">
                  <div class="el-form-item__content">
                    <div class="g-login-input el-input">
                      <input
                        v-model="registerData.password"
                        type="password"
                        autocomplete="new-password"
                        :placeholder="t('login_page.placeholder_set_password')"
                        class="el-input__inner"
                      />
                    </div>
                  </div>
                </div>
                <div class="el-form-item is-success is-required">
                  <div class="el-form-item__content">
                    <div class="g-login-input el-input">
                      <input
                        v-model="registerData.confirmPassword"
                        type="password"
                        autocomplete="new-password"
                        :placeholder="
                          t('login_page.placeholder_confirm_password')
                        "
                        class="el-input__inner"
                      />
                    </div>
                  </div>
                </div>
                <div class="el-form-item">
                  <div class="el-form-item__content">
                    <div class="g-login-input el-input">
                      <input
                        v-model="registerData.name"
                        type="text"
                        autocomplete="name"
                        :placeholder="t('login_page.placeholder_nickname')"
                        class="el-input__inner"
                      />
                    </div>
                  </div>
                </div>
              </form>


              <!-- 登录辅助选项 -->
              <div
                v-if="isLogin"
                class="c-login__main__login-assist"
              >
                <label id="checkbox-remember" class="el-checkbox">
                  <span class="el-checkbox__input">
                    <plv-checkbox v-model="rememberAccount"></plv-checkbox>
                  </span>
                  <span class="el-checkbox__label">
                    {{ t('login_page.remember_account') }}
                  </span>
                </label>
                <span class="c-login__main__login-assist__forget">
                  <router-link to="/forget">
                    {{ t('login_page.forgot_password') }}
                  </router-link>
                </span>
              </div>

              <!-- 登录按钮 -->
              <button
                v-if="isLogin"
                id="button-login"
                type="button"
                class="c-login__main__submit"
                :disabled="isLoading"
                @click="handleLogin"
              >
                <span v-if="!isLoading">{{ t('login_page.btn_login') }}</span>
                <span v-else>{{ t('login_page.btn_logging_in') }}</span>
              </button>

              <!-- 注册按钮 -->
              <button
                v-if="!isLogin"
                id="button-register"
                type="button"
                class="c-login__main__submit"
                :disabled="isLoading"
                @click="handleRegister"
              >
                <span v-if="!isLoading">
                  {{ t('login_page.btn_register') }}
                </span>
                <span v-else>{{ t('login_page.btn_registering') }}</span>
              </button>
            </div>

            <p class="c-login__footer">
              <a :href="`${BRAND_SITE_URL.replace(/\/$/, '')}/privacy`" target="_blank" rel="noopener noreferrer">{{ t('login_page.legal_privacy') }}</a>
              ·
              <a :href="`${BRAND_SITE_URL.replace(/\/$/, '')}/terms`" target="_blank" rel="noopener noreferrer">{{ t('login_page.legal_terms') }}</a>
            </p>
            <!-- 登录页脚 -->
            <div class="c-login__footer">
              <div
                v-if="isLogin"
                class="c-login__footer__go-register"
              >
                {{ t('login_page.footer_no_account') }}
                <a
                  href="javascript:void(0)"
                  @click.prevent="switchLoginRegister"
                >
                  <span class="c-login__footer__go-register__link">
                    {{ t('login_page.footer_free_register') }}
                  </span>
                </a>
              </div>
              <div v-if="!isLogin" class="c-login__footer__go-register">
                {{ t('login_page.footer_has_account') }}
                <a
                  href="javascript:void(0)"
                  @click.prevent="switchLoginRegister"
                >
                  <span class="c-login__footer__go-register__link">
                    {{ t('login_page.footer_quick_login') }}
                  </span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部 -->
    <footer v-if="!onlyCard" class="c-footer">
      <p class="c-footer__info">
        {{ t('login_page.footer_powered') }}
        <a :href="BRAND_SITE_URL" target="_blank" rel="noopener noreferrer">
          {{ BRAND_NAME }}
        </a>
      </p>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted, computed, watch } from 'vue';
import { storeToRefs } from 'pinia';
import router from '@/router';
import {
  Checkbox as PlvCheckbox,
  Toast,
  Dropdown as PlvDropdown,
  DropdownMenu as PlvDropdownMenu,
  DropdownItem as PlvDropdownItem
} from '@polyv/polyv-ui/lib-admin';
import {
  getLoginCaptcha,
  login,
  registerByEmail,
  sendEmailCode,
  startGoogleLogin
} from '../apis/auth';
import { TOKEN_KEY } from '@/utils/const';
import {
  clearAuthSessionExpired,
  hasAuthSessionExpired,
  getStoredAuthToken
} from '@/utils/auth-session';
import { isValidEmail } from '@/utils/auth-form';
import { formatRequestErrorMessage } from '@/request/plugin/format-request-error-message';
import {
  OFFICIAL_LOGIN_STORAGE_KEY,
  loadOfficialLoginQuery,
  resolveOfficialLoginParams,
  resolveOfficialLoginReturn,
  saveOfficialLoginQuery
} from '@/utils/official-login-return';
import { useUserInfoStore } from '@/store/user-info';
import { BRAND_NAME, BRAND_LOGO_URL, BRAND_SITE_URL } from '@/constants/brand';
import { switchAppLanguage, useI18n } from '@/intl/i18n';
import { isValidNewPassword } from '@/utils/password-policy';
import { ADMIN_LANGUAGES, useSystemSettingStore, type Language } from '@/store/system-setting';
import { useDeployInfoStore } from '@/store/deploy-info';
import { buildGoogleRedirectUrl } from '@/utils/oauth-callback';
import { getVodPrivateRuntimeField } from '@/utils/vod-private-runtime';

const props = defineProps({
  gatewayLoginMode: {
    type: Boolean,
    default: false
  }
});

const { t } = useI18n();
const systemSettingStore = useSystemSettingStore();
const { language: currentLanguage } = storeToRefs(systemSettingStore);
const deployInfoStore = useDeployInfoStore();
const { googleLoginEnabled } = storeToRefs(deployInfoStore);
const emailVerificationRequired = computed(
  () => deployInfoStore.emailVerificationRequired === true
);

const languageOptions = computed(() =>
  ADMIN_LANGUAGES.map((value) => ({
    value,
    label: t(`common_nav.lang_${value}`)
  }))
);

const currentLangLabel = computed(() =>
  t(`common_nav.lang_${currentLanguage.value}`)
);

async function onPickLanguage(lang: Language) {
  await switchAppLanguage(lang);
}


const getHashPath = () => {
  const hash = window.location.hash.replace('#', '');
  return hash.includes('?') ? hash.slice(0, hash.indexOf('?')) : hash;
};

const isLogin = ref(props.gatewayLoginMode || getHashPath() === '/login');

// 登录表单数据
const loginData = reactive({
  email: '',
  password: ''
});
const showLoginPassword = ref(false);

function toggleLoginPassword() {
  showLoginPassword.value = !showLoginPassword.value;
}

const handleGoogleLogin = () => {
  if (googleRedirecting.value) {
    return;
  }
  if (!googleLoginEnabled.value) {
    Toast.error(t('login_page.toast_google_unavailable'));
    return;
  }
  try {
    googleRedirecting.value = true;
    startGoogleLogin(buildGoogleRedirectUrl());
  } catch (error) {
    googleRedirecting.value = false;
    Toast.error(
      formatRequestErrorMessage(
        error,
        t('login_page.toast_google_unavailable')
      )
    );
  }
};

const registerData = reactive({
  email: '',
  password: '',
  confirmPassword: '',
  name: '',
  emailCode: ''
});

const emailCodeSending = ref(false);
const emailCodeCountdown = ref(0);
let emailCodeCountdownTimer: ReturnType<typeof setInterval> | null = null;


// 其他状态
const rememberAccount = ref(false);
const isLoading = ref(false);
const googleRedirecting = ref(false);
const accountList = ref(false);
const form = ref('');
const email = ref('');
const onlyCard = ref(false);
const productId = ref<string | null>(null);
const sessionExpiredNotice = ref(false);

const getOnlyCardMode = () => {
  const hash = window.location.hash || '';
  const query = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '';
  return new URLSearchParams(query).get('onlyCard') === 'true';
};

const getProductIdMode = () => {
  const fromSearch = new URLSearchParams(window.location.search).get(
    'productId'
  );
  if (fromSearch) {
    return fromSearch;
  }
  // hash 路由下 query 挂在 #/login?productId= 之后，需要一并解析，
  // 否则未登录点支付会丢掉档位意图并被引导到站外支付页。
  const hash = window.location.hash || '';
  const hashQuery = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '';
  return new URLSearchParams(hashQuery).get('productId');
};

const ADMIN_LANGUAGE_STORAGE_KEY = 'cuplayer-admin-language';

const writeOfficialAuthCookie = (cookie: {
  name: string;
  value: string;
  domain?: string;
  path: string;
  secure: boolean;
  sameSite: string;
}) => {
  const parts = [`${cookie.name}=${cookie.value}`];
  if (cookie.domain) parts.push(`Domain=${cookie.domain}`);
  parts.push(`Path=${cookie.path}`);
  if (cookie.secure) parts.push('Secure');
  parts.push(`SameSite=${cookie.sameSite}`);
  document.cookie = parts.join('; ');
};

const redirectAfterLogin = async (defaultPath: string) => {
  const params = resolveOfficialLoginParams({
    hash: window.location.hash,
    search: window.location.search,
    stored: loadOfficialLoginQuery(window.sessionStorage)
  });
  const token = window.localStorage.getItem(TOKEN_KEY) || '';
  const decision = resolveOfficialLoginReturn({
    from: params.from,
    returnUrl: params.returnUrl,
    consoleOrigin: window.location.origin,
    token,
    authCookieDomain: getVodPrivateRuntimeField('authCookieDomain')
  });
  if (decision.externalRedirect && decision.cookie) {
    writeOfficialAuthCookie(decision.cookie);
    window.sessionStorage.removeItem(OFFICIAL_LOGIN_STORAGE_KEY);
    window.location.assign(decision.externalRedirect);
    return;
  }
  window.sessionStorage.removeItem(OFFICIAL_LOGIN_STORAGE_KEY);
  if (productId.value) {
    router.push({
      path: '/solutions/plans',
      query: { buyProductId: productId.value }
    });
    return;
  }
  router.push(defaultPath);
};

const sendFormLoginSuccessMessage = () => {
  try {
    window.parent.postMessage(
      {
        type: 'CUPLAYER_MESSAGE',
        payload: {
          event: 'formLoginSuccess'
        }
      },
      '*'
    );
  } catch (error) {
    console.error('发送登录成功消息失败:', error);
  }
};

// 初始加载状态，用于检查 token 并尝试静默登录
const initialLoading = ref(true);

const syncAuthPageMode = () => {
  isLogin.value = props.gatewayLoginMode || getHashPath() === '/login';
};

const switchRoute = (type: 'login' | 'register') => {
  const target = type === 'login' ? '/login' : '/register';
  const hash = window.location.hash.replace('#', '');
  const currentQuery = hash.includes('?') ? hash.slice(hash.indexOf('?')) : '';
  if (getHashPath() !== target) {
    router.push(target + currentQuery);
  }
  syncAuthPageMode();
};


// 注册
const switchLoginRegister = () => {
  if (isLogin.value) {
    switchRoute('register');
  } else {
    switchRoute('login');
  }
};


const startEmailCodeCountdown = () => {
  emailCodeCountdown.value = 60;
  if (emailCodeCountdownTimer) {
    clearInterval(emailCodeCountdownTimer);
  }
  emailCodeCountdownTimer = setInterval(() => {
    if (emailCodeCountdown.value <= 1) {
      emailCodeCountdown.value = 0;
      if (emailCodeCountdownTimer) {
        clearInterval(emailCodeCountdownTimer);
        emailCodeCountdownTimer = null;
      }
      return;
    }
    emailCodeCountdown.value -= 1;
  }, 1000);
};

const handleSendEmailCode = async () => {
  const email = registerData.email.trim();
  if (!email) {
    Toast.error(t('login_page.toast_email_required_for_code'));
    return;
    if (!isValidEmail(email)) {
      Toast.error(t('login_page.toast_email_invalid'));
      return;
    }
  }

  emailCodeSending.value = true;
  try {
    await sendEmailCode({ email, locale: currentLanguage.value });
    Toast.success(t('login_page.toast_email_code_sent'));
    startEmailCodeCountdown();
  } catch (e) {
    Toast.error(
      formatRequestErrorMessage(e, t('login_page.toast_email_code_send_fail'))
    );
  } finally {
    emailCodeSending.value = false;
  }
};

const loginCaptchaId = ref('');
const loginCaptchaImage = ref('');
const loginCaptchaAnswer = ref('');
const loginCaptchaLoading = ref(false);
let loginCaptchaRequest = 0;

async function refreshLoginCaptcha() {
  const requestId = ++loginCaptchaRequest;
  loginCaptchaId.value = '';
  loginCaptchaImage.value = '';
  loginCaptchaAnswer.value = '';
  loginCaptchaLoading.value = isLogin.value;
  if (!isLogin.value) return;
  try {
    const challenge = await getLoginCaptcha();
    if (requestId !== loginCaptchaRequest || !challenge.captchaId || !challenge.imgBase64) return;
    loginCaptchaId.value = challenge.captchaId;
    loginCaptchaImage.value = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(challenge.imgBase64);
  } catch {
    // Keep the refresh button available so a network failure can be retried.
  } finally {
    if (requestId === loginCaptchaRequest) loginCaptchaLoading.value = false;
  }
}

watch(isLogin, () => { void refreshLoginCaptcha(); }, { immediate: true });

// 处理密码登录
const handlePasswordLogin = async () => {
  if (isLoading.value) {
    return;
  }
  const email = loginData.email.trim();
  if (!email || !loginData.password) {
    Toast.error(t('login_page.toast_email_password_required'));
    return;
  }

  const answer = loginCaptchaAnswer.value.trim();
  if (!loginCaptchaId.value || !/^[a-z0-9]{4}$/i.test(answer)) {
    Toast.error(t(loginCaptchaId.value ? 'auth_modal.captcha_required' : 'auth_modal.captcha_unavailable'));
    return;
  }
  isLoading.value = true;
  try {
    const token = await login({
      email,
      password: loginData.password,
      captchaId: loginCaptchaId.value,
      captchaAnswer: answer
    });
    if (!token || !getStoredAuthToken()) {
      Toast.error(t('login_page.toast_login_session_missing'));
      return;
    }

    useUserInfoStore().clearUserInfo();
    Toast.success(t('login_page.toast_login_success'));
    if (onlyCard.value) {
      sendFormLoginSuccessMessage();
      return;
    }
    await redirectAfterLogin('/');
  } catch (e) {
    void refreshLoginCaptcha();
    Toast.error(
      formatRequestErrorMessage(e, t('login_page.toast_login_fail'))
    );
  } finally {
    isLoading.value = false;
  }
};

// 处理登录
const handleLogin = async () => {
  if (isLogin.value) {
    await handlePasswordLogin();
  }
};

const handleRegister = async () => {
  if (isLoading.value) {
    return;
  }
  const email = registerData.email.trim();
  const password = registerData.password;
  const confirmPassword = registerData.confirmPassword;

  if (!email || !password) {
    Toast.error(t('login_page.toast_email_password_required'));
    return;
  }
  if (!isValidEmail(email)) {
    Toast.error(t('login_page.toast_email_invalid'));
    return;
  }
  if (emailVerificationRequired.value && !registerData.emailCode.trim()) {
    Toast.error(t('login_page.toast_email_code_required'));
    return;
  }
  if (!isValidNewPassword(password)) {
    Toast.error(t('login_page.toast_password_length'));
    return;
  }
  if (password !== confirmPassword) {
    Toast.error(t('login_page.toast_password_mismatch'));
    return;
  }

  isLoading.value = true;
  try {
    await registerByEmail({
      email,
      code: registerData.emailCode.trim() || '',
      password,
      name: registerData.name.trim() || undefined
    });

    // 注册接口不保证直接下发会话：没有会话就把用户带回登录页并带上邮箱，
    // 而不是提示成功后落到一个仍未登录的首页
    if (!getStoredAuthToken()) {
      loginData.email = email;
      loginData.password = '';
      switchRoute('login');
      Toast.success(t('login_page.toast_register_need_login'));
      return;
    }

    Toast.success(t('login_page.toast_register_success'));
    if (onlyCard.value) {
      sendFormLoginSuccessMessage();
      return;
    }
    await redirectAfterLogin('/');
  } catch (e) {
    Toast.error(
      formatRequestErrorMessage(e, t('login_page.toast_register_fail'))
    );
  } finally {
    isLoading.value = false;
  }
};

const handlePopState = () => {
  syncAuthPageMode();
};

let removeRouterAfterEach: (() => void) | null = null;

const notifySessionExpired = () => {
  if (hasAuthSessionExpired()) {
    sessionExpiredNotice.value = true;
    Toast.error(t('login_page.toast_session_expired'));
    window.setTimeout(clearAuthSessionExpired, 8000);
  }
};

/** 静默登录超时上限：后端无响应时也必须把登录表单画出来 */
const SILENT_LOGIN_TIMEOUT_MS = 2500;

const withTimeout = (promise: Promise<any>, ms: number): Promise<any> =>
  new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('silent-login-timeout'));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        window.clearTimeout(timer);
        reject(error);
      }
    );
  });

onMounted(async () => {
  removeRouterAfterEach = router.afterEach(() => {
    syncAuthPageMode();
  });
  syncAuthPageMode();
  onlyCard.value = getOnlyCardMode();
  productId.value = getProductIdMode();
  window.addEventListener('popstate', handlePopState);
  const urlParams = resolveOfficialLoginParams({
    hash: window.location.hash,
    search: window.location.search,
    stored: null
  });
  if (urlParams.from || urlParams.returnUrl) {
    saveOfficialLoginQuery(window.sessionStorage, urlParams);
  } else {
    window.sessionStorage.removeItem(OFFICIAL_LOGIN_STORAGE_KEY);
  }

  // 检查是否有 token，如果有则静默获取用户信息
  const token = window.localStorage.getItem(TOKEN_KEY);
  if (token) {
    const userInfoStore = useUserInfoStore();
    let redirected = false;
    try {
      const userInfo = await withTimeout(
        userInfoStore.getUserInfo(true),
        SILENT_LOGIN_TIMEOUT_MS
      );
      if (userInfo) {
        await redirectAfterLogin('/');
        redirected = true;
      }
    } catch (error) {
      console.warn('Silent login failed, token may be expired:', error);
    } finally {
      initialLoading.value = false;
      if (!redirected) {
        notifySessionExpired();
      }
    }
  } else {
    initialLoading.value = false;
    notifySessionExpired();
  }
});

onUnmounted(() => {
  window.removeEventListener('popstate', handlePopState);
  removeRouterAfterEach?.();
  if (emailCodeCountdownTimer) {
    clearInterval(emailCodeCountdownTimer);
    emailCodeCountdownTimer = null;
  }
});
</script>

<style lang="scss" scoped>
:deep(.plv-checkbox) {
  display: block;
  margin-right: 0;
}

:deep(.plv-checkbox__inner) {
  display: block;
}

.g-layout {
  position: relative;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  height: auto;
  overflow-x: hidden;
  min-width: auto;
  min-height: 100vh;
  padding: 104px 32px 56px;
  isolation: isolate;
  background:
    radial-gradient(circle at 10% 14%, rgb(15 118 110 / 17%), transparent 27%),
    radial-gradient(circle at 91% 17%, rgb(15 118 110 / 14%), transparent 24%),
    radial-gradient(circle at 50% 110%, rgb(15 118 110 / 12%), transparent 30%),
    linear-gradient(180deg, #e7f5f3 0%, #ffffff 48%, #ffffff 100%);
}

.g-layout::before {
  position: absolute;
  z-index: -1;
  inset: 0;
  background-image:
    linear-gradient(rgb(15 118 110 / 5%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(15 118 110 / 5%) 1px, transparent 1px);
  background-size: 42px 42px;
  mask-image: linear-gradient(to bottom, black, transparent 78%);
  pointer-events: none;
  content: '';
}

.p-pc-page {
  font-size: 14px;
}

.g-layout.only-card-page {
  justify-content: center;
  min-width: auto;
  min-height: 100vh;
  padding: 24px;
  background:
    radial-gradient(circle at 50% 0%, rgb(15 118 110 / 13%), transparent 34%),
    #e7f5f3;
}

.g-layout.only-card-page .c-header,
.g-layout.only-card-page .c-footer {
  display: none;
}

.g-layout.only-card-page .c-main-container {
  width: min(460px, 100%);
  max-width: 460px;
  min-width: 0;
  margin: auto;
}

.g-layout.only-card-page .c-main {
  display: block;
  min-height: 0;
}

.g-layout.only-card-page .c-main__right {
  padding: 8px 18px;
}

.c-header {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 80px;
  z-index: 10;
}

.c-header__logo {
  position: absolute;
  top: 50%;
  left: 36px;
  display: flex;
  align-items: center;
  gap: 18px;
  transform: translateY(-50%);
}

.c-header__logo a {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 15px;
  box-sizing: border-box;
  border: 1px solid #99f6e4;
  border-radius: 999px;
  background: #f0fdfa;
  color: #0f766e;
  font-size: 13px;
  font-weight: 650;
  text-decoration: none;
  cursor: pointer;
}

.c-header__logo a:hover {
  border-color: #14b8a6;
  background: #ccfbf1;
  color: #115e59;
}

.c-header__logo img {
  display: block;
  height: 35px;
  width: auto;
  max-width: 170px;
  object-fit: contain;
}

.c-header__slogan {
  padding-left: 18px;
  border-left: 1px solid #e7f5f3;
  color: #475569;
  font-size: 13px;
  font-weight: 560;
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.c-header__actions {
  position: absolute;
  top: 50%;
  right: 36px;
  display: flex;
  align-items: center;
  gap: 18px;
  transform: translateY(-50%);
}

.c-header__home {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 14px 0 5px;
  border: 1px solid rgb(20 184 166 / 90%);
  border-radius: 999px;
  background: rgb(255 255 255 / 78%);
  box-shadow: 0 8px 22px rgb(17 94 89 / 8%);
  color: #172554;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  backdrop-filter: blur(12px);
  transition:
    color 160ms ease,
    border-color 160ms ease,
    background 160ms ease,
    transform 160ms ease;
}

.c-header__home:hover {
  border-color: #14b8a6;
  background: #ffffff;
  color: #0f766e;
  transform: translateY(-1px);
}

.c-header__home:active {
  transform: translateY(0);
}

.c-header__home:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 3px;
}

.c-header__home-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #f8fafc;
  color: #0f766e;
  font-size: 15px;
}

.c-header__nav {
  position: relative;
  font-size: 0;
}

.c-header__nav li {
  position: relative;
  display: inline-block;
  padding: 0;
  height: 18px;
  color: #475569;
  font-size: 14px;
  line-height: 16px;
  cursor: pointer;
}

.c-header__nav li:nth-child(n + 2)::before {
  position: absolute;
  left: 0;
  width: 1px;
  height: 14px;
  background: #ffffff;
  content: '';
  top: 2px;
  opacity: 0.6;
}

.c-header__nav li a {
  color: #64748b;
  text-decoration: none;
}

.c-header__nav-lang {
  cursor: pointer;
}

.c-header__nav-lang-trigger {
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 0 12px;
  border-radius: 9px;
  color: #475569;
  font-size: 14px;
  cursor: pointer;
  user-select: none;
  transition:
    color 150ms ease,
    background 150ms ease;
}

.c-header__nav-lang-trigger:hover {
  color: #172554;
  background: rgb(255 255 255 / 72%);
}

.c-header__nav-lang-option--current {
  font-weight: 600;
  color: #0f766e;
}

.c-login__lang-only-card {
  position: absolute;
  top: 12px;
  right: 16px;
  z-index: 20;
}

.c-login__lang-only-card-trigger {
  display: inline-block;
  padding: 4px 10px;
  font-size: 13px;
  color: #475569;
  border: 1px solid #e2e8f0;
  border-radius: 4px;
  cursor: pointer;
  user-select: none;
  background: #ffffff;
}

.c-login__lang-only-card-option--current {
  font-weight: 600;
  color: #0f766e;
}

.c-main-container {
  position: relative;
  width: min(1120px, 100%);
  min-width: 0;
  max-width: none;
  min-height: 640px;
  margin: auto;
  border: 1px solid rgb(231 245 243 / 90%);
  background: #ffffff;
  border-radius: 28px;
  overflow: hidden;
  box-shadow:
    0 30px 80px rgb(17 94 89 / 14%),
    0 6px 20px rgb(17 94 89 / 6%);
}

.c-main {
  width: 100%;
  height: auto;
  min-height: 640px;
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(430px, 0.92fr);
}

.c-main__left {
  position: relative;
  display: flex;
  min-width: 0;
  overflow: hidden;
  padding: 58px 62px 48px;
  box-sizing: border-box;
  background:
    linear-gradient(
      145deg,
      rgb(15 118 110 / 96%),
      rgb(15 118 110 / 94%) 56%,
      rgb(15 118 110 / 94%)
    ),
    #0f766e;
  color: #ffffff;
}

.c-main__left::before {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgb(255 255 255 / 7%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(255 255 255 / 7%) 1px, transparent 1px);
  background-size: 46px 46px;
  mask-image: linear-gradient(140deg, black, transparent 76%);
  content: '';
}

.c-main__left::after {
  position: absolute;
  right: -170px;
  bottom: -210px;
  width: 520px;
  height: 520px;
  border: 1px solid rgb(255 255 255 / 16%);
  border-radius: 50%;
  box-shadow:
    0 0 0 70px rgb(255 255 255 / 4%),
    0 0 0 140px rgb(255 255 255 / 3%);
  content: '';
}

.c-main__left-glow {
  position: absolute;
  top: -90px;
  right: -80px;
  width: 300px;
  height: 300px;
  border-radius: 50%;
  background: rgb(20 184 166 / 32%);
  filter: blur(48px);
}

.c-main__left-content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  width: 100%;
}

.c-main__kicker {
  display: inline-flex;
  align-self: flex-start;
  padding: 7px 11px;
  border: 1px solid rgb(255 255 255 / 22%);
  border-radius: 999px;
  background: rgb(255 255 255 / 10%);
  color: rgb(255 255 255 / 76%);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.15em;
}

.c-main__headline {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 38px 0 22px;
  color: #ffffff;
  font-size: clamp(34px, 4vw, 54px);
  font-weight: 720;
  letter-spacing: -0.04em;
  line-height: 1.13;
}

.c-main__description {
  max-width: 520px;
  margin: 0;
  color: rgb(231 245 243 / 78%);
  font-size: 14px;
  line-height: 1.8;
}

.c-main__flow {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 38px;
  max-width: 480px;
}

.c-main__flow-item {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 62px;
  padding: 10px 16px 10px 10px;
  border: 1px solid rgb(255 255 255 / 13%);
  border-radius: 14px;
  background: rgb(255 255 255 / 8%);
  backdrop-filter: blur(12px);
}

.c-main__flow-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: rgb(255 255 255 / 14%);
  color: #ffffff;
  font-size: 11px;
  font-weight: 720;
}

.c-main__flow-item div {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.c-main__flow-item strong {
  color: #ffffff;
  font-size: 14px;
  font-weight: 620;
}

.c-main__flow-item small {
  margin-top: 4px;
  color: rgb(231 245 243 / 56%);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.11em;
}

.c-main__trust {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  margin-top: auto;
  padding-top: 34px;
  color: rgb(231 245 243 / 68%);
  font-size: 11px;
  letter-spacing: 0.03em;
}

.c-main__trust span {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.c-main__trust i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #14b8a6;
}

.c-main__trust i.is-violet {
  background: #14b8a6;
}

.c-main__trust i.is-green {
  background: #0f766e;
}

.c-main__right {
  display: flex;
  width: auto;
  height: auto;
  min-width: 0;
  position: relative;
  padding: 12px 22px;
  box-sizing: border-box;
  background:
    radial-gradient(circle at 100% 0%, rgb(15 118 110 / 7%), transparent 31%),
    #ffffff;
}











.c-login {
  width: 100%;
  height: auto;
  display: flex;
  flex-direction: column;
  min-height: 100%;
}

.c-login__main {
  position: relative;
  flex: 1 1 auto;
  margin: 0 auto;
  width: min(100%, 390px);
  min-width: 0;
  padding: 48px 0 26px;
  box-sizing: border-box;
}

.c-login__eyebrow {
  display: inline-flex;
  align-items: center;
  margin-bottom: 12px;
  color: #0f766e;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}

.c-login__session-notice {
  margin-bottom: 18px;
  padding: 11px 13px;
  border: 1px solid #f97316;
  border-radius: 11px;
  background: #fff7ed;
  color: #c2410c;
  font-size: 12px;
  line-height: 1.55;
}

.c-login__eyebrow::before {
  width: 18px;
  height: 2px;
  margin-right: 8px;
  border-radius: 999px;
  background: linear-gradient(90deg, #c2410c, #b4400f);
  content: '';
}

.c-login__title {
  margin: 0 0 18px;
  color: #172554;
  font-size: 29px;
  font-weight: 700;
  letter-spacing: -0.035em;
  line-height: 1.3;
}

.c-login__google {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  min-height: 50px;
  padding: 0 16px;
  border: 1px solid #dcebe7;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 1px 2px rgb(15 23 42 / 4%);
  color: #334155;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition:
    border-color 160ms ease,
    background 160ms ease,
    box-shadow 160ms ease;
}

.c-login__google:hover:not(:disabled) {
  border-color: #99f6e4;
  background: #f8fffd;
  box-shadow: 0 4px 12px rgb(15 118 110 / 9%);
}

.c-login__google:disabled {
  cursor: wait;
  opacity: 0.72;
}

.c-login__google:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 2px;
}

.c-login__google-icon {
  flex: 0 0 auto;
  width: 20px;
  height: 20px;
}

.c-login__divider {
  display: flex;
  align-items: center;
  gap: 14px;
  margin: 16px 0 18px;
  color: #94a3b8;
  font-size: 12px;
  line-height: 1;
}

.c-login__divider::before,
.c-login__divider::after {
  flex: 1;
  height: 1px;
  background: #e7f5f3;
  content: '';
}

.el-form {
  margin-bottom: 8px;
}

.el-form-item {
  margin-bottom: 15px;
}

.el-form-item__content {
  margin-left: 0;
}

.g-login-input {
  width: 100%;
}

.el-input__inner {
  width: 100%;
  height: 50px;
  padding: 0 16px;
  border: 1px solid #e7f5f3;
  border-radius: 12px;
  box-sizing: border-box;
  font-size: 14px;
  color: #172554;
  background: #f8fafc;
  box-shadow: 0 0 0 0 rgb(15 118 110 / 0%);
  transition:
    border-color 160ms ease,
    background 160ms ease,
    box-shadow 160ms ease;
}

.el-input__inner:focus {
  border-color: #14b8a6;
  background: #ffffff;
  box-shadow: 0 0 0 4px rgb(15 118 110 / 10%);
  outline: none;
}

.el-input__inner::placeholder {
  color: #64748b;
}

.el-input--suffix {
  position: relative;
}

.el-input__suffix {
  position: absolute;
  right: 5px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  gap: 5px;
  pointer-events: auto;
  z-index: 1;
}

.el-input--suffix .el-input__inner {
  padding-right: 36px;
}

.el-input__password-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 4px;
  border: 0;
  background: transparent;
  cursor: pointer;
  line-height: 1;
}

.el-icon-view.is-visible {
  color: #0f766e;
}

.el-input__validateIcon {
  color: #0f766e;
}










.email-code-container {
  display: flex;
  gap: 10px;
  align-items: center;
}

.email-code-input {
  flex: 1;
  height: 50px;
  padding: 0 16px;
  border: 1px solid #e7f5f3;
  border-radius: 12px;
  background: #f8fafc;
  font-size: 14px;
  box-sizing: border-box;
}

.email-code-button {
  min-width: 120px;
  height: 50px;
  padding: 0 12px;
  border: 1px solid #14b8a6;
  border-radius: 12px;
  background: #f8fafc;
  color: #0f766e;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.email-code-button:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.c-scan-qr__header {
  font-size: 24px;
  line-height: 34px;
  font-weight: 700;
  margin-bottom: 60px;

  h4 {
    text-align: center;
    color: #172554;
    font-size: 24px;
  }
}

.c-scan-qr__content {
  display: flex;
  justify-content: center;
  flex-direction: column;
  align-items: center;
  position: relative;
  margin-bottom: 10px;
}

.c-scan-qr__content__container {
  width: 246px;
  height: 246px;
  position: relative;
}

.c-scan-qr__content__scan-code {
  display: flex;
  justify-content: center;
  align-items: center;
  background: url('../assets/images/qrcode-bg.png') no-repeat;
  background-size: contain;
  padding: 10px;
}

.c-scan-qr__content__tips {
  margin-top: 40px;
  font-size: 14px;
  color: #172554;
  word-break: break-word;
}






.qr-code-container {
  width: 246px;
  height: 246px;
  position: relative;
  margin: 0 auto 20px;
  background: #f8fafc;
  border-top-right-radius: 8px;
  box-shadow: 0 0 0 1px #f1f5f9 inset;
}

.qr-code-image {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 90%;
  height: 90%;
  border: none;
  border-radius: 8px;
}

.qr-code-loading {
  width: 200px;
  height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 8px;
  margin: 0 auto;
  color: #64748b;
}

.c-login__main__login-assist {
  margin: 2px 0 24px;
  color: #172554;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.el-checkbox {
  display: flex;
  align-items: center;
}

.el-checkbox__input {
  position: relative;
  display: inline-block;
  margin-right: 8px;
}

.el-checkbox__inner {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 1px solid #e2e8f0;
  border-radius: 2px;
  background-color: #ffffff;
  position: relative;
  transition: all 0.3s;
}

.el-checkbox__original {
  position: absolute;
  opacity: 0;
  margin: 0;
  width: 0;
  height: 0;
}

.el-checkbox__label {
  color: #475569;
  font-size: 13px;
}

.c-login__main__login-assist__forget {
  color: #0f766e;
  cursor: pointer;
  font-size: 14px;
}

.c-login__main__login-assist__forget a {
  color: inherit;
  text-decoration: none;
}

.c-login__main__login-assist__forget:hover,
.c-login__main__login-assist__forget a:hover {
  color: #0f766e;
}

.c-login__main__submit {
  width: 100%;
  height: 50px;
  border-radius: 12px;
  background: linear-gradient(110deg, #c2410c, #b4400f 58%, #b4400f);
  box-shadow: 0 12px 24px rgb(194 65 12 / 22%);
  color: #ffffff;
  border: none;
  font-size: 15px;
  font-weight: 650;
  cursor: pointer;
  transition:
    box-shadow 180ms ease,
    transform 180ms ease,
    filter 180ms ease;
  margin-top: 8px;
}

.c-login__main__submit:hover:not(:disabled) {
  box-shadow: 0 16px 30px rgb(194 65 12 / 28%);
  filter: brightness(1.04);
  transform: translateY(-1px);
}

.c-login__main__submit:disabled {
  background: #f97316;
  box-shadow: none;
  cursor: not-allowed;
}

.c-login__footer {
  position: relative;
  flex-shrink: 0;
  min-height: 76px;
  border-top: 1px solid #e7f5f3;
  display: flex;
  align-items: center;
  justify-content: center;
}

.c-login__footer__go-register {
  color: #64748b;
  font-size: 13px;
}

.c-login__footer__go-register__link {
  color: #0f766e;
  cursor: pointer;
  text-decoration: none;
}

.c-login__footer__go-register__link:hover {
  color: #0f766e;
  text-decoration: underline;
}

.c-footer {
  width: 100%;
  margin-top: 26px;
  text-align: center;
}

.c-footer__info {
  margin: 0;
  color: #64748b;
  line-height: 17px;
  font-size: 12px;
  opacity: 0.82;
}

.c-footer__info a {
  color: #0f766e;
  text-decoration: none;
  margin: 0 5px;
}

.c-footer__info a:hover {
  text-decoration: underline;
}

.c-footer__info img {
  margin: 0 5px;
  vertical-align: middle;
}

.c-scan-qr__content__scan-code__mask {
  position: absolute;
  width: 240px;
  height: 240px;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 1;
  background: rgb(23 37 84 / 94%);
  border-radius: 50%;
}

.c-scan-qr__content__scan-code__loading-img-container {
  position: absolute;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  cursor: pointer;
}

.c-scan-qr__content__scan-code__loading-img {
  width: 29px;
  height: 29px;
  z-index: 2;
}

.c-scan-qr__content__scan-code__loading-img-container span {
  margin-top: 8px;
  font-size: 16px;
  color: #ffffff;
  line-height: 22px;
  height: 22px;
}

@media (width <= 1100px) {
  .c-main-container {
    width: min(980px, 100%);
  }

  .c-main {
    grid-template-columns: minmax(0, 1fr) minmax(410px, 0.9fr);
  }

  .c-main__left {
    padding-right: 42px;
    padding-left: 42px;
  }

  .c-main__headline {
    font-size: clamp(32px, 4.2vw, 46px);
  }
}

@media (width <= 900px) {
  .g-layout {
    padding-top: 96px;
  }

  .c-main-container {
    width: min(490px, 100%);
    min-height: 0;
    border-radius: 24px;
  }

  .c-main {
    display: block;
    min-height: 0;
  }

  .c-main__left {
    display: none;
  }

  .c-main__right {
    padding: 10px 20px;
  }

  .c-login__main {
    padding-top: 38px;
  }

  .c-header__slogan {
    display: none;
  }
}

@media (width <= 760px) {
  .c-header__official-back > span { display: none; }
  .g-layout {
    padding: 86px 16px 28px;
  }

  .c-header {
    height: 72px;
  }

  .c-header__logo {
    left: 16px;
  }

  .c-header__logo img {
    height: 31px;
    max-width: 145px;
  }

  .c-header__actions {
    right: 16px;
    gap: 8px;
  }

  .c-header__home {
    min-height: 36px;
    padding-right: 11px;
    font-size: 12px;
  }

  .c-header__nav-lang-trigger {
    min-height: 34px;
    padding: 0 8px;
    font-size: 12px;
  }

  .c-login__main {
    width: 86%;
    padding: 30px 0 20px;
  }

  .c-login__title {
    font-size: 25px;
  }

  .c-login__footer {
    min-height: 68px;
  }

  .c-footer {
    margin-top: 18px;
  }
}

@media (width <= 520px) {
  .g-layout {
    padding: 82px 10px 22px;
  }

  .c-main-container {
    border-radius: 20px;
  }

  .c-header__home {
    min-height: 34px;
    padding: 0 10px 0 4px;
    font-size: 11px;
  }

  .c-header__home-icon {
    width: 28px;
    height: 28px;
  }

  .c-main__right {
    padding: 8px 14px;
  }

  .c-login__main {
    width: 88%;
  }


  .email-code-button {
    min-width: 104px;
    padding: 0 8px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .c-header__home,
  .c-header__nav-lang-trigger,
  .el-input__inner,
  .c-login__main__submit {
    transition: none;
  }
}
</style>
