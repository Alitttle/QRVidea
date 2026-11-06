<template>
  <pwc-popup
    v-model="visible"
    :title="t('user_list.add_user_dialog_title')"
    width="520px"
    :show-footer-btn="false"
    @close="handleClose"
  >
    <pwc-form-wrap
      ref="formRef"
      :form-data="formData"
      :form-rules="formRules"
      label-model="inline"
      :label-width="72"
    >
      <pwc-form-item
        form-field="phone"
        :label="t('user_list.add_user_label_phone')"
        :validate-data="formData.phone"
        :blur-validate="false"
      >
        <pwc-input
          v-model="formData.phone"
          :placeholder="t('user_list.add_user_placeholder_phone')"
          :maxlength="16"
        />
      </pwc-form-item>
      <pwc-form-item
        v-if="!isChild"
        form-field="realName"
        :label="t('user_list.add_user_label_real_name')"
        :validate-data="formData.realName"
        :blur-validate="false"
      >
        <pwc-input
          v-model="formData.realName"
          :placeholder="t('user_list.add_user_placeholder_real_name')"
          :maxlength="32"
        />
      </pwc-form-item>
      <pwc-form-item>
        <div class="popup-actions">
          <pwc-button type="ordinary" @click="handleClose">
            {{ t('user_list.add_user_btn_cancel') }}
          </pwc-button>
          <pwc-button
            type="primary"
            :loading="submitting"
            :disabled="submitting"
            @click="handleSubmit"
          >
            {{ t('user_list.add_user_btn_confirm') }}
          </pwc-button>
        </div>
      </pwc-form-item>
    </pwc-form-wrap>
  </pwc-popup>
</template>

<script lang="ts" setup>
import {
  PwcButton,
  PwcFormItem,
  PwcFormWrap,
  PwcInput,
  PwcPopup,
  useToast,
  type ValidatorRules
} from '@polyv/vue-components';
import { computed, reactive, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useUserInfoStore } from '@/store/user-info';
import { ynToBool } from '@/utils/yn-to-bool';
import { createViewerApi } from '@/apis/viewer';
import { isValidViewerPhone } from '@/tools/userList';
import { useI18n } from '@/intl/i18n';

const props = defineProps<{
  value: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:value', value: boolean): void;
  (e: 'success'): void;
}>();

const { toast } = useToast();
const { t } = useI18n();
const { userInfo } = storeToRefs(useUserInfoStore());
const isChild = computed(() => ynToBool(userInfo.value?.isChild));

const visible = computed({
  get: () => props.value,
  set: (value: boolean) => emit('update:value', value)
});

const formRef = ref<InstanceType<typeof PwcFormWrap>>();
const submitting = ref(false);

const formData = reactive({
  phone: '',
  realName: ''
});

const normalizePhone = (value: string) =>
  String(value || '').replace(/[\s\-()]/g, '');

const formRules = computed<ValidatorRules>(() => ({
  phone: [
    {
      required: true,
      message: t('user_list.add_user_rule_phone_required'),
      trigger: 'blur'
    },
    {
      validator: (_rule, value, callback) => {
        const phone = normalizePhone(value);

        if (!phone) {
          callback();
          return;
        }

        if (!isValidViewerPhone(phone)) {
          callback(new Error(t('user_list.add_user_rule_phone_invalid')));
          return;
        }

        callback();
      },
      trigger: 'blur'
    }
  ]
}));

const resetForm = () => {
  formData.phone = '';
  formData.realName = '';
};

watch(
  () => props.value,
  (value) => {
    if (value) {
      resetForm();
    }
  }
);

const handleClose = () => {
  visible.value = false;
  resetForm();
};

const submitForm = async () => {
  const payload: { phone: string; realName?: string } = {
    phone: normalizePhone(formData.phone)
  };
  if (!isChild.value) {
    payload.realName = (formData.realName || '').trim();
  }
  await createViewerApi(payload);
  toast.success(t('user_list.add_user_toast_success'));
  emit('success');
  handleClose();
};

const handleSubmit = async () => {
  if (submitting.value) return;
  submitting.value = true;
  try {
    try {
      await formRef.value?.validateCurrentForm({
        showErrorMessage: true,
        scrollIntoViewOnFailed: true
      });
    } catch {
      // 表单校验错误已由表单组件展示，不调用提交接口。
      return;
    }
    await submitForm();
  } finally {
    // 接口异常由全局请求错误插件展示，并恢复按钮以便用户重试。
    submitting.value = false;
  }
};
</script>

<style lang="scss" scoped>
.popup-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
