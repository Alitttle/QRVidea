<template>
  <div class="sub-accounts-page">
    <secure-page-panel>
      <page-section-header :title="t('sub_accounts.title')" />

      <div class="page-content">
        <div class="toolbar">
          <div class="search-input">
            <plv-input
              v-model="keyword"
              :placeholder="t('sub_accounts.search_placeholder')"
              suffix-icon="search"
              clearable
              @keyup.enter.native="reload"
              @suffix-click="reload"
              @clear="reload"
            />
          </div>
          <div class="quota-text">
            {{ t('sub_accounts.quota', { used, max }) }}
          </div>
          <cuplayer-button type="normal" @click="openHelpDoc">
            {{ t('sub_accounts.btn_help') }}
          </cuplayer-button>
          <cuplayer-button
            type="normal"
            :disabled="max > 0 && used >= max"
            @click="openCreate"
          >
            {{ t('sub_accounts.btn_add') }}
          </cuplayer-button>
        </div>

        <plv-table v-loading="loading" :data="list" :show-header="true">
          <plv-table-column
            prop="childemail"
            :title="t('sub_accounts.col_email')"
            min-width="180"
          />
          <plv-table-column
            prop="childusername"
            :title="t('sub_accounts.col_name')"
            min-width="120"
          />
          <plv-table-column :title="t('sub_accounts.col_role')" width="120">
            <template #default="{ rowData }">
              {{ t(subAccountRoleLabelKey(rowData.userlevel)) }}
            </template>
          </plv-table-column>
          <plv-table-column
            prop="expiredate"
            :title="t('sub_accounts.col_expire')"
            width="140"
          />
          <plv-table-column
            :title="t('sub_accounts.col_actions')"
            width="220"
            fixed="right"
            align="right"
          >
            <template #default="{ rowData }">
              <cuplayer-button
                link-btn
                type="operate"
                @click="openEdit(rowData)"
              >
                {{ t('sub_accounts.btn_edit') }}
              </cuplayer-button>
              <cuplayer-button
                v-if="rowData.userlevel === 7"
                link-btn
                type="operate"
                @click="openAccess(rowData)"
              >
                {{ t('sub_accounts.btn_access') }}
              </cuplayer-button>
              <cuplayer-button
                link-btn
                type="normal"
                @click="handleDelete(rowData)"
              >
                {{ t('sub_accounts.btn_delete') }}
              </cuplayer-button>
            </template>
          </plv-table-column>
        </plv-table>

        <div class="pagination-container">
          <plv-config-provider :locale="polyvPaginationLocale">
            <plv-pagination
              v-model="page"
              background
              :layout="['total', 'prev', 'pager', 'next']"
              :total-record="total"
              :page-size.sync="pageSize"
              @currentChange="onPage"
            />
          </plv-config-provider>
        </div>
      </div>
    </secure-page-panel>

    <plv-dialog
      v-model="formVisible"
      :title="
        editingId ? t('sub_accounts.dialog_edit') : t('sub_accounts.dialog_add')
      "
      width="560px"
      :close-on-click-modal="false"
    >
      <div class="form-grid">
        <label
          v-if="!editingId"
          :class="{ 'is-required': isFieldRequired('email') }"
        >
          {{ t('sub_accounts.field_email') }}
        </label>
        <plv-input
          v-if="!editingId"
          v-model="form.email"
          :placeholder="t('sub_accounts.field_email_placeholder')"
        />

        <label :class="{ 'is-required': isFieldRequired('username') }">
          {{ t('sub_accounts.field_username') }}
        </label>
        <plv-input
          v-model="form.childusername"
          :placeholder="t('sub_accounts.field_username_placeholder')"
        />

        <label :class="{ 'is-required': isFieldRequired('password') }">
          {{
            editingId
              ? t('sub_accounts.field_password_optional')
              : t('sub_accounts.field_password')
          }}
        </label>
        <pwc-form-wrap
          ref="formWrapRef"
          class="password-form-wrap"
          :form-data="form"
          :form-rules="passwordFormRules"
        >
          <pwc-form-item
            class="password-form-item"
            form-field="password"
            :validate-data="form.password"
          >
            <pwc-input
              v-model="form.password"
              type="password"
              :maxlength="SUB_ACCOUNT_PASSWORD_MAX_LENGTH"
              show-word-limit
              :placeholder="t('sub_accounts.field_password_placeholder')"
            />
          </pwc-form-item>
        </pwc-form-wrap>

        <label :class="{ 'is-required': isFieldRequired('role') }">
          {{ t('sub_accounts.field_role') }}
        </label>
        <plv-select v-model="form.userlevel" style="width: 100%">
          <plv-select-option
            v-for="opt in roleOptions"
            :key="opt.value"
            :label="t(opt.labelKey)"
            :value="opt.value"
          />
        </plv-select>

        <template v-if="showCataPick">
          <label :class="{ 'is-required': isFieldRequired('cata') }">
            {{ t('sub_accounts.field_cata') }}
          </label>
          <div class="pick-row">
            <span class="pick-value">
              {{ form.cataName || t('sub_accounts.cata_placeholder') }}
            </span>
            <cuplayer-button type="operate" link-btn @click="openCataPick">
              {{ t('sub_accounts.btn_pick_cata') }}
            </cuplayer-button>
          </div>
        </template>

        <label :class="{ 'is-required': isFieldRequired('expire') }">
          {{ t('sub_accounts.field_expire') }}
        </label>
        <pwc-date-picker
          class="expire-picker"
          :value="form.expiredate || undefined"
          type="date"
          format="YYYY-MM-DD"
          value-format="YYYY-MM-DD"
          :placeholder="t('sub_accounts.expire_placeholder')"
          clearable
          @input="onExpireInput"
        />

        <template v-if="showViewAll">
          <label :class="{ 'is-required': isFieldRequired('videoScope') }">
            {{ t('sub_accounts.field_video_scope') }}
          </label>
          <div class="radio-row">
            <label>
              <input
                v-model="form.viewAllVideosEnabled"
                type="radio"
                value="N"
              />
              {{ t('sub_accounts.video_self') }}
            </label>
            <label>
              <input
                v-model="form.viewAllVideosEnabled"
                type="radio"
                value="Y"
              />
              {{ t('sub_accounts.video_all') }}
            </label>
          </div>
        </template>

        <template v-if="showUpdatePasswd">
          <label>{{ t('sub_accounts.field_update_passwd') }}</label>
          <div class="radio-row">
            <label>
              <input
                v-model="form.updatePasswdEnabled"
                type="radio"
                value="N"
              />
              {{ t('sub_accounts.no') }}
            </label>
            <label>
              <input
                v-model="form.updatePasswdEnabled"
                type="radio"
                value="Y"
              />
              {{ t('sub_accounts.yes') }}
            </label>
          </div>
        </template>
      </div>
      <template #footer>
        <div class="dialog-footer">
          <cuplayer-button type="cancel" @click="formVisible = false">
            {{ t('sub_accounts.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="normal"
            :loading="submitting"
            @click="submitForm"
          >
            {{ t('sub_accounts.btn_confirm') }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>

    <plv-dialog
      v-model="accessVisible"
      :title="t('sub_accounts.dialog_access')"
      width="520px"
      :close-on-click-modal="false"
    >
      <div class="form-grid">
        <label>{{ t('sub_accounts.access_type') }}</label>
        <plv-select v-model="accessForm.type" style="width: 100%">
          <plv-select-option :label="t('sub_accounts.access_all')" :value="0" />
          <plv-select-option
            :label="t('sub_accounts.access_deny')"
            :value="1"
          />
          <plv-select-option
            :label="t('sub_accounts.access_allow')"
            :value="2"
          />
        </plv-select>
        <label v-if="accessForm.type === 1">
          {{ t('sub_accounts.access_deny_catalog') }}
        </label>
        <div v-if="accessForm.type === 1" class="pick-row">
          <span class="pick-value">
            {{ accessDenyLabel || t('sub_accounts.cata_placeholder') }}
          </span>
          <cuplayer-button type="operate" link-btn @click="openAccessCataPick">
            {{ t('sub_accounts.btn_pick_cata') }}
          </cuplayer-button>
        </div>
        <label v-if="accessForm.type === 2">
          {{ t('sub_accounts.access_allow_catalog') }}
        </label>
        <div v-if="accessForm.type === 2" class="pick-row">
          <span class="pick-value">
            {{ accessAllowLabel || t('sub_accounts.cata_placeholder') }}
          </span>
          <cuplayer-button type="operate" link-btn @click="openAccessCataPick">
            {{ t('sub_accounts.btn_pick_cata') }}
          </cuplayer-button>
        </div>
        <label>{{ t('sub_accounts.access_api') }}</label>
        <plv-input
          v-model="accessForm.permissions"
          :placeholder="t('sub_accounts.access_api_placeholder')"
        />
      </div>
      <template #footer>
        <div class="dialog-footer">
          <cuplayer-button type="cancel" @click="accessVisible = false">
            {{ t('sub_accounts.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="normal"
            :loading="submitting"
            @click="submitAccess"
          >
            {{ t('sub_accounts.btn_confirm') }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>

    <category-pick-dialog
      :visible="cataPickVisible"
      :multiple="cataPickMultiple"
      :selected-ids="cataPickSelectedIds"
      :title="t('sub_accounts.dialog_pick_cata')"
      :loading-text="t('sub_accounts.cata_loading')"
      :empty-text="t('sub_accounts.cata_empty')"
      :cancel-text="t('sub_accounts.btn_cancel')"
      :confirm-text="t('sub_accounts.btn_confirm')"
      @update:visible="cataPickVisible = $event"
      @confirm="onCataPicked"
    />
  </div>
</template>

<script lang="ts" setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { docsUrl } from '@/constants/brand';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import CategoryPickDialog from '@/pages/account/category-pick-dialog.vue';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';
import {
  createUserChildrenApi,
  deleteUserChildrenApi,
  getUserChildrenAccessApi,
  getUserChildrenDetailApi,
  getUserChildrenListApi,
  updateUserChildrenAccessApi,
  updateUserChildrenApi,
  type UserChildrenItem
} from '@/apis/user-children';
import {
  SUB_ACCOUNT_ROLE_OPTIONS,
  subAccountRoleLabelKey
} from '@/utils/sub-account-role';
import { toExpireDateValue } from '@/utils/sub-account-expire';
import {
  isSubAccountFieldRequired,
  SUB_ACCOUNT_PASSWORD_MAX_LENGTH,
  type SubAccountFormField
} from '@/utils/sub-account-form';
import { isValidNewPassword } from '@/utils/password-policy';
import {
  catalogLabels,
  formatCatalogIds,
  parseCatalogIds
} from '@/utils/catalog-ids';
import { loadSubAccountCatalogLookup } from '@/utils/catalog-tree-load';
import { ChildUserLevel } from '@/utils/sub-account-nav';
import {
  PwcDatePicker,
  PwcFormItem,
  PwcFormWrap,
  PwcInput,
  type ValidatorRules
} from '@polyv/vue-components';
import {
  ConfigProvider as PlvConfigProvider,
  Dialog as PlvDialog,
  Input as PlvInput,
  Select as PlvSelect,
  SelectOption as PlvSelectOption,
  Table as PlvTable,
  TableColumn as PlvTableColumn,
  Pagination as PlvPagination,
  Toast
} from '@polyv/polyv-ui/lib-admin';

const { t } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();

const loading = ref(false);
const submitting = ref(false);
const list = ref<UserChildrenItem[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(10);
const keyword = ref('');
const used = ref(0);
const max = ref(0);

const formVisible = ref(false);
const editingId = ref('');
const formWrapRef = ref<InstanceType<typeof PwcFormWrap>>();
const roleOptions = SUB_ACCOUNT_ROLE_OPTIONS;

const form = reactive({
  email: '',
  password: '',
  childusername: '',
  userlevel: ChildUserLevel.OPERATOR as number,
  expiredate: '',
  viewAllVideosEnabled: 'Y' as 'Y' | 'N',
  updatePasswdEnabled: 'N' as 'Y' | 'N',
  cataid: null as number | null,
  cataName: ''
});

const showViewAll = computed(
  () =>
    form.userlevel !== ChildUserLevel.LIVE_ADMINISTRATOR &&
    form.userlevel !== ChildUserLevel.DISTRIBUTOR
);
const showUpdatePasswd = computed(
  () =>
    form.userlevel === ChildUserLevel.UPLOADER ||
    form.userlevel === ChildUserLevel.CLASSFIER
);
const showCataPick = computed(
  () =>
    form.userlevel === ChildUserLevel.CLASSFIER ||
    form.userlevel === ChildUserLevel.MAINTAINER
);

const accessVisible = ref(false);
const accessChildId = ref('');
const accessForm = reactive({
  type: 0,
  denyCatalog: '',
  allowCatalog: '',
  permissions: ''
});
const accessDenyNames = ref<Record<number, string>>({});
const accessAllowNames = ref<Record<number, string>>({});

const cataPickVisible = ref(false);
const cataPickMultiple = ref(false);
const cataPickMode = ref<'form' | 'access'>('form');
const cataPickSelectedIds = ref<number[]>([]);

const accessDenyLabel = computed(() =>
  labelForCatalog(accessForm.denyCatalog, accessDenyNames.value)
);
const accessAllowLabel = computed(() =>
  labelForCatalog(accessForm.allowCatalog, accessAllowNames.value)
);

function labelForCatalog(raw: string, names: Record<number, string>) {
  return catalogLabels(parseCatalogIds(raw), names);
}

watch(
  () => form.userlevel,
  () => {
    if (!showCataPick.value) {
      form.cataid = null;
      form.cataName = '';
    }
  }
);

async function reload() {
  loading.value = true;
  try {
    const res = await getUserChildrenListApi({
      page: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value || undefined
    });
    list.value = res.list || [];
    total.value = res.total || 0;
    used.value = res.used ?? 0;
    max.value = res.max ?? 0;
  } catch {
    // API 不可用时不把 max 留在 0，避免误禁用「添加」
    list.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function onPage(p: number) {
  page.value = p;
  void reload();
}

function resetForm() {
  form.email = '';
  form.password = '';
  form.childusername = '';
  form.userlevel = ChildUserLevel.OPERATOR;
  form.expiredate = '';
  form.viewAllVideosEnabled = 'Y';
  form.updatePasswdEnabled = 'N';
  form.cataid = null;
  form.cataName = '';
}

function formMode() {
  return editingId.value ? 'edit' : 'create';
}

function isFieldRequired(field: SubAccountFormField) {
  return isSubAccountFieldRequired(field, formMode());
}

/** 新建和改密使用统一账号密码规则；编辑未填密码则跳过。 */
const passwordFormRules = computed<ValidatorRules>(() => {
  if (editingId.value && !form.password) {
    return { password: [] };
  }
  return {
    password: [{
      validator: (_rule, value, callback) => {
        if (isValidNewPassword(value)) callback();
        else callback(new Error(t('account_password.err_pattern')));
      }
    }]
  };
});

function onExpireInput(val: unknown) {
  form.expiredate = toExpireDateValue(val);
}

/** 子账号使用说明帮助页（需求 #22692 第3部分） */
const SUB_ACCOUNT_HELP_URL = docsUrl('help/2026/08283910.html');

function openHelpDoc() {
  if (!SUB_ACCOUNT_HELP_URL) {
    return;
  }
  window.open(SUB_ACCOUNT_HELP_URL, '_blank', 'noopener');
}

function openCreate() {
  editingId.value = '';
  resetForm();
  formVisible.value = true;
}

async function openEdit(row: UserChildrenItem) {
  editingId.value = row.childuserid;
  resetForm();
  const detail = await getUserChildrenDetailApi(row.childuserid);
  form.childusername = detail.childusername || '';
  form.userlevel = Number(detail.userlevel ?? ChildUserLevel.OPERATOR);
  form.expiredate = toExpireDateValue(detail.expiredate);
  form.viewAllVideosEnabled = (detail.viewAllVideosEnabled as 'Y' | 'N') || 'Y';
  form.updatePasswdEnabled = (detail.updatePasswdEnabled as 'Y' | 'N') || 'N';
  form.cataid =
    detail.cataid != null && Number(detail.cataid) > 0
      ? Number(detail.cataid)
      : null;
  form.cataName = '';
  if (form.cataid != null) {
    try {
      const { names } = await loadSubAccountCatalogLookup();
      form.cataName = catalogLabels([form.cataid], names);
    } catch {
      form.cataName = '';
    }
  }
  formVisible.value = true;
}

async function submitForm() {
  try {
    await formWrapRef.value?.validateCurrentForm({
      showErrorMessage: true
    });
  } catch {
    return;
  }
  if (!form.childusername || !form.expiredate) {
    Toast.error(t('sub_accounts.err_required'));
    return;
  }
  if (!editingId.value && (!form.email || !form.password)) {
    Toast.error(t('sub_accounts.err_required'));
    return;
  }
  if (showCataPick.value && form.cataid == null) {
    Toast.error(t('sub_accounts.err_cata_required'));
    return;
  }
  submitting.value = true;
  const wasCreate = !editingId.value;
  try {
    if (editingId.value) {
      await updateUserChildrenApi(editingId.value, {
        childusername: form.childusername,
        password: form.password || undefined,
        userlevel: form.userlevel,
        expiredate: form.expiredate,
        viewAllVideosEnabled: form.viewAllVideosEnabled,
        updatePasswdEnabled: form.updatePasswdEnabled,
        cataid: showCataPick.value ? (form.cataid ?? undefined) : undefined
      });
      Toast.success(t('sub_accounts.msg_updated'));
    } else {
      await createUserChildrenApi({
        email: form.email,
        password: form.password,
        childusername: form.childusername,
        userlevel: form.userlevel,
        expiredate: form.expiredate,
        viewAllVideosEnabled: form.viewAllVideosEnabled,
        updatePasswdEnabled: form.updatePasswdEnabled,
        cataid: showCataPick.value ? (form.cataid ?? undefined) : undefined
      });
      Toast.success(t('sub_accounts.msg_created'));
    }
    formVisible.value = false;
    if (wasCreate) {
      // 添加成功后回到第 1 页全量列表，保证新子账号立即可见（需求 #22692 第3部分）
      page.value = 1;
      keyword.value = '';
    }
    await reload();
  } finally {
    submitting.value = false;
  }
}

async function handleDelete(row: UserChildrenItem) {
  if (!window.confirm(t('sub_accounts.confirm_delete'))) return;
  await deleteUserChildrenApi(row.childuserid);
  Toast.success(t('sub_accounts.msg_deleted'));
  await reload();
}

async function openAccess(row: UserChildrenItem) {
  accessChildId.value = row.childuserid;
  const res = (await getUserChildrenAccessApi(row.childuserid)) as {
    application?: {
      type?: number;
      denyCatalog?: string;
      allowCatalog?: string;
      permissions?: string;
    };
  };
  accessForm.type = Number(res?.application?.type ?? 0);
  accessForm.denyCatalog = res?.application?.denyCatalog || '';
  accessForm.allowCatalog = res?.application?.allowCatalog || '';
  accessForm.permissions = res?.application?.permissions || '';
  accessDenyNames.value = {};
  accessAllowNames.value = {};
  try {
    const { names } = await loadSubAccountCatalogLookup();
    accessDenyNames.value = names;
    accessAllowNames.value = names;
  } catch {
    // 名称加载失败时展示占位，不回退成分类 ID
  }
  accessVisible.value = true;
}

function openCataPick() {
  cataPickMode.value = 'form';
  cataPickMultiple.value = false;
  cataPickSelectedIds.value = form.cataid != null ? [form.cataid] : [];
  cataPickVisible.value = true;
}

function openAccessCataPick() {
  cataPickMode.value = 'access';
  cataPickMultiple.value = true;
  const raw =
    accessForm.type === 1 ? accessForm.denyCatalog : accessForm.allowCatalog;
  cataPickSelectedIds.value = parseCatalogIds(raw);
  cataPickVisible.value = true;
}

function onCataPicked(payload: {
  ids: number[];
  names: Record<number, string>;
}) {
  if (cataPickMode.value === 'form') {
    const id = payload.ids[0] ?? null;
    form.cataid = id;
    form.cataName = id != null ? payload.names[id] || String(id) : '';
    return;
  }
  const joined = formatCatalogIds(payload.ids);
  if (accessForm.type === 1) {
    accessForm.denyCatalog = joined;
    accessDenyNames.value = payload.names;
  } else {
    accessForm.allowCatalog = joined;
    accessAllowNames.value = payload.names;
  }
}

async function submitAccess() {
  submitting.value = true;
  try {
    await updateUserChildrenAccessApi(accessChildId.value, {
      type: accessForm.type,
      denyCatalog: accessForm.denyCatalog || undefined,
      allowCatalog: accessForm.allowCatalog || undefined,
      permissions: accessForm.permissions || undefined
    });
    Toast.success(t('sub_accounts.msg_updated'));
    accessVisible.value = false;
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  void reload();
});
</script>

<style scoped lang="scss">
.page-content {
  padding: 16px 0;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.search-input {
  width: 240px;
}
.quota-text {
  color: #475569;
  flex: 1;
}
.pagination-container {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
.form-grid {
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: 12px 8px;
  align-items: center;

  .is-required::before {
    content: '*';
    color: #DC2626;
    margin-right: 4px;
  }
}
.password-form-wrap,
.password-form-item {
  width: 100%;
  min-width: 0;
}
.password-form-item {
  :deep(.pwc-form-item__content),
  :deep(.pwc-form-base) {
    width: 100%;
  }
}
.radio-row {
  display: flex;
  gap: 16px;
}
.pick-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.pick-value {
  flex: 1;
  min-width: 0;
  color: #172554;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.expire-picker {
  width: 100%;
  :deep(.pwc-form-base),
  :deep(.pwc-date-picker__reference) {
    width: 100%;
  }
}
.dialog-footer {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
  width: 100%;
}
</style>
