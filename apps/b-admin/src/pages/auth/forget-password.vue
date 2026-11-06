<template>
  <auth-page-shell>
    <h4 class="c-login__title">
      {{ t('forget_password_page.title_request') }}
    </h4>
    <p class="c-login__desc">{{ t('forget_password_page.desc_request') }}</p>

    <form class="el-form" @submit.prevent="handleSubmit">
      <div class="el-form-item">
        <input
          v-model="email"
          type="email"
          autocomplete="email"
          :placeholder="t('forget_password_page.placeholder_email')"
          class="el-input__inner"
        />
      </div>
      <button
        type="submit"
        class="c-login__main__submit"
        :disabled="isLoading || sent"
      >
        {{
          isLoading
            ? t('forget_password_page.btn_sending')
            : sent
              ? t('forget_password_page.btn_sent')
              : t('forget_password_page.btn_send')
        }}
      </button>
    </form>

    <p v-if="sent" class="c-reset-status">
      {{ t('forget_password_page.toast_send_success') }}
    </p>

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
import { ref } from 'vue';
import { storeToRefs } from 'pinia';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import { sendResetPasswordEmail } from '@/apis/auth';
import { useI18n } from '@/intl/i18n';
import { useSystemSettingStore } from '@/store/system-setting';
import AuthPageShell from './auth-page-shell.vue';

const { t } = useI18n();
const { language } = storeToRefs(useSystemSettingStore());
const email = ref('');
const isLoading = ref(false);
const sent = ref(false);

async function handleSubmit() {
  const value = email.value.trim();
  if (!value) {
    Toast.error(t('forget_password_page.toast_email_required'));
    return;
  }

  isLoading.value = true;
  try {
    await sendResetPasswordEmail({
      email: value,
      locale: language.value
    });
    sent.value = true;
    Toast.success(t('forget_password_page.toast_send_success'));
  } catch (error) {
    Toast.error(
      (error as Error).message || t('forget_password_page.toast_send_fail')
    );
  } finally {
    isLoading.value = false;
  }
}
</script>
