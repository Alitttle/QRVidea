<template>
  <auth-page-shell>
    <h4 class="c-login__title">{{ t('forget_password_page.title_reset') }}</h4>

    <p v-if="status === 'loading'" class="c-reset-status">
      {{ t('forget_password_page.desc_reset_loading') }}
    </p>

    <template v-else-if="status === 'success'">
      <p class="c-login__desc">
        {{ t('forget_password_page.desc_reset_success') }}
      </p>
      <div class="c-reset-result">
        <p class="c-reset-result__label">
          {{ t('forget_password_page.label_new_password') }}
        </p>
        <p class="c-reset-result__password">{{ newPassword }}</p>
      </div>
      <button type="button" class="c-login__main__submit" @click="goLogin">
        {{ t('forget_password_page.btn_go_login') }}
      </button>
    </template>

    <template v-else>
      <p class="c-reset-status c-reset-status--error">
        {{ errorMessage || t('forget_password_page.toast_link_invalid') }}
      </p>
      <button type="button" class="c-login__main__submit" @click="goForget">
        {{ t('forget_password_page.btn_resend') }}
      </button>
    </template>

    <template #footer>
      <div class="c-login__footer__link">
        <router-link to="/login">
          {{ t('forget_password_page.footer_back_login') }}
        </router-link>
      </div>
    </template>
  </auth-page-shell>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from '@/hooks/use-router';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import { resetPassword } from '@/apis/auth';
import { useI18n } from '@/intl/i18n';
import AuthPageShell from './auth-page-shell.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

type ResetStatus = 'loading' | 'success' | 'error';

const status = ref<ResetStatus>('loading');
const newPassword = ref('');
const errorMessage = ref('');

function readResetParams() {
  const email = String(route.query.user || route.query.email || '').trim();
  const lip = String(route.query.lip || '').trim();
  const ts = String(route.query.ts || '').trim();
  return { email, lip, ts };
}

async function performReset() {
  const { email, lip, ts } = readResetParams();
  if (!email || !lip || !ts) {
    status.value = 'error';
    errorMessage.value = t('forget_password_page.toast_link_invalid');
    return;
  }

  status.value = 'loading';
  try {
    const res = (await resetPassword({ email, lip, ts })) as {
      data?: { password?: string };
      password?: string;
    };
    const password = res?.data?.password ?? res?.password;
    if (!password) {
      throw new Error(t('forget_password_page.toast_reset_fail'));
    }
    newPassword.value = password;
    status.value = 'success';
    Toast.success(t('forget_password_page.desc_reset_success'));
  } catch (error) {
    status.value = 'error';
    errorMessage.value =
      (error as Error).message || t('forget_password_page.toast_reset_fail');
  }
}

function goLogin() {
  router.push('/login');
}

function goForget() {
  router.push('/forget');
}

onMounted(() => {
  performReset();
});
</script>
