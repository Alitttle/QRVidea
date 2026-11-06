<template>
  <div class="account-info-page">
    <div class="account-info-root">
      <!-- 账号信息页面内容保留 -->
      <div class="account-info-body">
        <!-- 右侧内容 -->
        <secure-page-panel class="account-info-content">
          <page-section-header :title="t('account_info.page_title')" />
          <plv-form :model="form" label-width="157px" class="account-info-form">
            <plv-form-item
              :label="t('account_info.field_org_name')"
              prop="orgName"
            >
              <plv-input
                v-model="form.orgName"
                :placeholder="t('account_info.placeholder_org')"
              />
            </plv-form-item>
            <plv-form-item
              :label="t('account_info.field_contact_name')"
              prop="contactName"
            >
              <plv-input
                v-model="form.contactName"
                :placeholder="t('account_info.placeholder_contact')"
              />
            </plv-form-item>
            <plv-form-item
              :label="t('account_info.field_contact_phone')"
              prop="contactPhone"
            >
              <plv-input
                v-model="form.contactPhone"
                :placeholder="t('account_info.placeholder_phone')"
              />
            </plv-form-item>
            <plv-form-item
              :label="t('account_info.field_industry')"
              prop="industry"
            >
              <plv-select
                v-model="form.industry"
                :placeholder="t('account_info.placeholder_select_industry')"
              >
                <template v-for="group in industryList">
                  <plv-select-option-group
                    v-if="group.children && group.children.length"
                    :key="group.value"
                    :label="group.label"
                  >
                    <plv-select-option
                      v-for="opt in group.children"
                      :key="`${group.value}-${opt.value}`"
                      :label="opt.label"
                      :value="opt.value"
                    />
                  </plv-select-option-group>
                  <plv-select-option
                    v-else
                    :key="group.value"
                    :label="group.label"
                    :value="group.value"
                  />
                </template>
              </plv-select>
            </plv-form-item>
            <plv-form-item :label="t('account_info.field_scale')" prop="scale">
              <plv-select
                v-model="form.scale"
                :placeholder="t('account_info.placeholder_select_scale')"
              >
                <plv-select-option
                  v-for="opt in scaleList"
                  :key="opt.value"
                  :label="opt.label"
                  :value="opt.value"
                />
              </plv-select>
            </plv-form-item>
            <plv-form-item
              :label="t('account_info.field_website')"
              prop="website"
            >
              <plv-input
                v-model="form.website"
                :placeholder="t('account_info.placeholder_website')"
              />
            </plv-form-item>
            <plv-form-item>
              <cuplayer-button width="120px" @click="onSave">
                {{ t('account_info.btn_save') }}
              </cuplayer-button>
            </plv-form-item>
          </plv-form>
        </secure-page-panel>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  Input as PlvInput,
  Select as PlvSelect,
  SelectOption as PlvSelectOption,
  SelectOptionGroup as PlvSelectOptionGroup,
  Form as PlvForm,
  FormItem as PlvFormItem,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { useUserInfoStore } from '@/store/user-info';
import { UserInfo } from '@/types/user';
import { updateUserInfoApi } from '@/apis/user';
import { getAccountInfoSaveErrorKey } from './validate-account-info';
import {
  accountFormToUserPatch,
  userInfoToAccountForm
} from './map-account-info';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { useI18n } from '@/intl/i18n';
import {
  ACCOUNT_INDUSTRY_TREE,
  ACCOUNT_SCALE_META
} from '@/constants/account-info-industry-tree';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';

const userStore = useUserInfoStore();
const { t } = useI18n();

const industryList = computed(() =>
  ACCOUNT_INDUSTRY_TREE.map((group) => ({
    value: group.value,
    label: t(group.labelKey),
    children: group.children?.map((child) => ({
      value: child.value,
      label: t(child.labelKey)
    }))
  }))
);

const scaleList = computed(() =>
  ACCOUNT_SCALE_META.map((row) => ({
    value: row.value,
    label: t(row.labelKey)
  }))
);

const form = ref({
  orgName: '',
  contactName: '',
  contactPhone: '',
  industry: '',
  scale: '',
  website: ''
});

async function onSave() {
  const errorKey = getAccountInfoSaveErrorKey(form.value);
  if (errorKey) {
    Toast.error(t(errorKey));
    return;
  }
  await updateUserInfoApi(form.value);
  userStore.patchUserInfo(accountFormToUserPatch(form.value));
  Toast.success(t('account_info.toast_save_ok'));
}

function updateForm(user: UserInfo | undefined) {
  if (!user) {
    return;
  }
  form.value = userInfoToAccountForm(user);
}

onMounted(async () => {
  const result = await userStore.getUserInfo(true);
  updateForm(result);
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
}

@media (width <= 720px) {
  .account-info-content {
    min-width: 0;

    .account-info-form {
      max-width: 100%;
    }
  }

  .account-info-content :deep(.account-info-form .plv-form-item__label) {
    float: none;
    width: auto !important;
    padding: 0 0 7px;
    line-height: 1.45;
    text-align: left;
  }

  .account-info-content :deep(.account-info-form .plv-form-item__content) {
    margin-left: 0 !important;
  }

  .account-info-content :deep(.account-info-form .plv-form-item) {
    margin-bottom: 15px;
  }
}
</style>
