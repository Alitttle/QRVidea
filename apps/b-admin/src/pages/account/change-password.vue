<template>
  <div class="account-info-page">
    <div class="account-info-root">
      <!-- 账号信息页面内容保留 -->
      <div class="account-info-body">
        <!-- 右侧内容 -->
        <secure-page-panel
          v-if="userInfoStore.userInfo?.isHasPassword"
          class="account-info-content"
        >
          <page-section-header :title="t('account_password.title_change')" />
          <plv-form :model="form" label-width="157px" class="account-info-form">
            <plv-form-item
              :label="t('account_password.label_old')"
              prop="oldPassword"
            >
              <div class="old-password-wrap">
                <plv-input
                  v-model="form.oldPassword"
                  :placeholder="t('account_password.placeholder_old')"
                  type="password"
                />
                <router-link class="old-password-reset" to="/forget">
                  {{ t('account_password.label_reset') }}
                </router-link>
              </div>
            </plv-form-item>
            <plv-form-item
              :label="t('account_password.label_new')"
              prop="newPassword"
            >
              <plv-input
                v-model="form.newPassword"
                :placeholder="t('account_password.placeholder_new')"
                type="password"
              />
            </plv-form-item>
            <plv-form-item
              :label="t('account_password.label_confirm')"
              prop="ensureNewPassword"
            >
              <plv-input
                v-model="form.ensureNewPassword"
                :placeholder="t('account_password.placeholder_confirm')"
                type="password"
              />
            </plv-form-item>
            <plv-form-item>
              <cuplayer-button width="120px" @click="onSave">
                {{ t('account_password.btn_save') }}
              </cuplayer-button>
            </plv-form-item>
          </plv-form>
        </secure-page-panel>
        <secure-page-panel v-else class="account-info-content">
          <page-section-header :title="t('account_password.title_set')" />
          <plv-form
            :model="newPasswordForm"
            label-width="157px"
            class="account-info-form"
          >
            <plv-form-item
              :label="t('account_password.label_new')"
              prop="newPassword"
            >
              <plv-input
                v-model="newPasswordForm.password"
                :placeholder="t('account_password.placeholder_new')"
                type="password"
              />
            </plv-form-item>
            <plv-form-item
              :label="t('account_password.label_confirm')"
              prop="ensureNewPassword"
            >
              <plv-input
                v-model="newPasswordForm.confirmPassword"
                :placeholder="t('account_password.placeholder_confirm')"
                type="password"
              />
            </plv-form-item>
            <plv-form-item>
              <cuplayer-button width="120px" @click="setPassword">
                {{ t('account_password.btn_save') }}
              </cuplayer-button>
            </plv-form-item>
          </plv-form>
        </secure-page-panel>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import {
  Input as PlvInput,
  Form as PlvForm,
  FormItem as PlvFormItem,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { setPasswordApi, updatePasswordApi } from '@/apis/user';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { useUserInfoStore } from '@/store/user-info';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import { useI18n } from '@/intl/i18n';

const userInfoStore = useUserInfoStore();
const { t } = useI18n();

const form = ref({
  oldPassword: '',
  newPassword: '',
  ensureNewPassword: ''
});

const newPasswordForm = ref({
  password: '',
  confirmPassword: ''
});

async function onSave() {
  const pwdRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,16}$/;
  if (!pwdRegex.test(form.value.newPassword)) {
    return Toast.error(t('account_password.err_pattern'));
  }
  if (form.value.newPassword !== form.value.ensureNewPassword) {
    return Toast.error(t('account_password.err_mismatch'));
  }
  await updatePasswordApi({
    oldpassword: form.value.oldPassword,
    password: form.value.newPassword,
    confirmPassword: form.value.ensureNewPassword
  });
  Toast.success(t('account_password.toast_change_ok'));
}

async function setPassword() {
  const pwdRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,16}$/;
  if (!pwdRegex.test(newPasswordForm.value.password)) {
    return Toast.error(t('account_password.err_pattern'));
  }
  if (
    newPasswordForm.value.password !== newPasswordForm.value.confirmPassword
  ) {
    return Toast.error(t('account_password.err_mismatch'));
  }
  await setPasswordApi({
    password: newPasswordForm.value.password,
    confirmPassword: newPasswordForm.value.confirmPassword
  });
  await userInfoStore.getUserInfo(true);
  Toast.success(t('account_password.toast_set_ok'));
}

onMounted(async () => {
  await userInfoStore.getUserInfo();
});
</script>

<style scoped lang="scss">
// 设计稿token变量
$color-bg-main: #F8FAFC;
$color-title: #475569;
$color-link: #0F766E;
$color-link-vip: #DC2626;
$color-menu-active: #0F766E;
$color-menu: #475569;
$color-divider-light: #F1F5F9;

.account-info-page {
  height: 100%;
  overflow: auto;
}

.account-info-root {
  height: 100%;
  overflow: auto;
  background: $color-bg-main;
}

.account-info-content {
  min-width: 800px;

  .account-info-form {
    max-width: 600px;
  }

  .old-password-wrap {
    display: flex;
    align-items: center;
    gap: 12px;

    :deep(.plv-input) {
      flex: 1;
    }
  }

  .old-password-reset {
    color: #0F766E;
    font-size: 14px;
    white-space: nowrap;
    text-decoration: none;

    &:hover {
      color: #0F766E;
    }
  }

  :deep(.cuplayer-button--operate:hover) {
    background-color: $color-link !important;
  }
}
</style>
