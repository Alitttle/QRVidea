<template>
  <plv-dialog
    v-model="visible"
    :title="t('complete_information.title')"
    width="800px"
    closable
    @close="handleClose"
  >
    <plv-form
      :model="form"
      label-width="157px"
      class="complete-information-form"
      :rules="rules"
    >
      <plv-form-item
        :label="t('complete_information.label_email')"
        prop="email"
        required
      >
        <plv-input
          v-model="form.email"
          :placeholder="t('complete_information.placeholder_email')"
        />
      </plv-form-item>
      <plv-form-item
        :label="t('complete_information.label_org')"
        prop="orgName"
        required
      >
        <plv-input
          v-model="form.orgName"
          :placeholder="t('complete_information.placeholder_org')"
        />
      </plv-form-item>
      <plv-form-item
        :label="t('complete_information.label_contact')"
        prop="contactName"
        required
      >
        <plv-input
          v-model="form.contactName"
          :placeholder="t('complete_information.placeholder_contact')"
        />
      </plv-form-item>
      <plv-form-item>
        <cuplayer-button width="120px" @click="onSave">
          {{ t('complete_information.btn_save') }}
        </cuplayer-button>
      </plv-form-item>
    </plv-form>
  </plv-dialog>
</template>

<script lang="ts" setup>
import {
  Input as PlvInput,
  Form as PlvForm,
  FormItem as PlvFormItem,
  Dialog as PlvDialog,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { computed, ref } from 'vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { useUserInfoStore } from '@/store/user-info';
import { completeInformationApi } from '@/apis/auth';
import { getCookieApi } from '@/apis/user';
import { COOKIE_KEY } from '@/utils/const';
import { useI18n } from '@/intl/i18n';

const userInfoStore = useUserInfoStore();
const { t } = useI18n();

const props = defineProps<{
  value: boolean;
}>();
const emit = defineEmits(['input']);

const visible = computed({
  get: () => props.value,
  set: (value) => {
    emit('input', value);
  }
});

const form = ref({
  // 联系邮箱
  email: '',
  // 联系人姓名
  contactName: '',
  // 组织机构/公司名称
  orgName: ''
});

const rules = computed(() => ({
  email: [
    {
      type: 'string',
      message: t('complete_information.rule_email_required'),
      required: true
    },
    { type: 'email', message: t('complete_information.rule_email_format') }
  ],
  orgName: [
    {
      type: 'string',
      message: t('complete_information.rule_org_required'),
      required: true
    }
  ],
  contactName: [
    {
      type: 'string',
      message: t('complete_information.rule_contact_required'),
      required: true
    }
  ],
  password: [
    // const passwordRegex = /^(?=.*[0-9])(?=.*[a-zA-Z])[A-Za-z0-9`~!@#$%^*()_+-=?:|{}'",./\\;[\]]{8,16}$/;
    { type: 'string', message: '请输入密码', required: true },
    { type: 'string', min: 8, max: 16, message: '密码长度必须在8-16位之间' },
    {
      type: 'pattern',
      message: '密码必须包含数字和字母',
      pattern:
        /^(?=.*[0-9])(?=.*[a-zA-Z])[A-Za-z0-9`~!@#$%^*()_+-=?:|{}'",./\\;[\]]{8,16}$/
    }
  ]
}));

// 关闭弹窗
const handleClose = () => {
  visible.value = false;
};

// 保存
const onSave = async () => {
  if (!form.value.orgName.trim()) {
    Toast.error(t('complete_information.rule_org_required'));
    return;
  }
  if (!form.value.contactName.trim()) {
    Toast.error(t('complete_information.rule_contact_required'));
    return;
  }
  // 调用旧版完善用户信息接口(只传邮箱密码)
  await completeInformationApi({
    email: form.value.email,
    name: form.value.contactName,
    company: form.value.orgName
  });
  // 完善邮箱后强制刷新 ovp-sessionid（清本地 sessionId → get-cookie 重签）
  // 资料已保存；会话刷新失败时仍给明确反馈，避免静默无 Toast
  try {
    window.localStorage.removeItem(COOKIE_KEY);
    await getCookieApi();
    await userInfoStore.getUserInfo(true);
    Toast.success(t('complete_information.toast_save_ok'));
    visible.value = false;
  } catch {
    Toast.error(t('complete_information.toast_save_ok_session_refresh_fail'));
  }
};
</script>

<style scoped lang="scss">
.complete-information-form {
  width: 95% !important;
}
</style>
