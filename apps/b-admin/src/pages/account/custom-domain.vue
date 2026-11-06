<template>
  <div class="custom-domain-page">
    <secure-page-panel class="custom-domain-page__panel">
      <page-section-header
        :title="t('custom_domain.page_title')"
        :subtitle="t('custom_domain.page_subtitle')"
      />

      <div v-loading="loading" class="custom-domain-page__body">
        <div class="custom-domain-page__steps">
          <div
            v-for="(step, index) in stepItems"
            :key="step.key"
            class="custom-domain-page__step"
            :class="{
              'custom-domain-page__step--active': displayStep === index,
              'custom-domain-page__step--done': displayStep > index
            }"
          >
            <span class="custom-domain-page__step-index">{{ index + 1 }}</span>
            <span>{{ step.label }}</span>
          </div>
        </div>

        <section class="custom-domain-page__card">
          <div v-if="displayStep === 0" class="custom-domain-page__card-body">
            <div class="custom-domain-page__form-grid">
              <label
                class="custom-domain-page__label custom-domain-page__label--required"
              >
                {{ t('custom_domain.field_domain') }}
              </label>
              <div>
                <plv-input
                  v-model="form.aliasName"
                  :placeholder="t('custom_domain.placeholder_domain')"
                />
                <p class="custom-domain-page__hint">
                  {{ t('custom_domain.hint_domain_icp') }}
                </p>
              </div>

              <label
                class="custom-domain-page__label custom-domain-page__label--required"
              >
                {{ t('custom_domain.field_cert') }}
              </label>
              <div>
                <div
                  v-if="showCustomCertOption"
                  class="custom-domain-page__radio-group"
                >
                  <label class="custom-domain-page__radio-option">
                    <input
                      v-model="form.certType"
                      type="radio"
                      value="platform"
                    />
                    {{ t('custom_domain.cert_platform') }}
                  </label>
                  <label class="custom-domain-page__radio-option">
                    <input
                      v-model="form.certType"
                      type="radio"
                      value="custom"
                    />
                    {{ t('custom_domain.cert_custom') }}
                  </label>
                </div>
                <p v-else class="custom-domain-page__cert-platform-only">
                  {{ t('custom_domain.cert_platform') }}
                </p>
                <p class="custom-domain-page__hint">
                  {{
                    showCustomCertOption && form.certType === 'custom'
                      ? t('custom_domain.cert_custom_hint')
                      : t('custom_domain.cert_platform_hint')
                  }}
                </p>
              </div>

              <template
                v-if="showCustomCertOption && form.certType === 'custom'"
              >
                <label
                  class="custom-domain-page__label custom-domain-page__label--required"
                >
                  {{ t('custom_domain.field_cert_pem') }}
                </label>
                <div>
                  <div class="custom-domain-page__upload-row">
                    <div class="custom-domain-page__upload-cell">
                      <button
                        type="button"
                        class="custom-domain-page__upload"
                        :class="{
                          'custom-domain-page__upload--selected': certReady
                        }"
                        @click="triggerCertUpload"
                      >
                        {{ t('custom_domain.btn_upload_cert') }}
                      </button>
                      <span
                        v-if="certFileName"
                        class="custom-domain-page__upload-name"
                        :title="certFileName"
                      >
                        {{ certFileName }}
                      </span>
                    </div>
                    <div class="custom-domain-page__upload-cell">
                      <button
                        type="button"
                        class="custom-domain-page__upload"
                        :class="{
                          'custom-domain-page__upload--selected': keyReady
                        }"
                        @click="triggerKeyUpload"
                      >
                        {{ t('custom_domain.btn_upload_key') }}
                      </button>
                      <span
                        v-if="keyFileName"
                        class="custom-domain-page__upload-name"
                        :title="keyFileName"
                      >
                        {{ keyFileName }}
                      </span>
                    </div>
                  </div>
                  <input
                    ref="certFileInputRef"
                    type="file"
                    accept=".pem,.crt,.cer"
                    class="custom-domain-page__hidden-input"
                    @change="onCertFileChange"
                  />
                  <input
                    ref="keyFileInputRef"
                    type="file"
                    accept=".key,.pem"
                    class="custom-domain-page__hidden-input"
                    @change="onKeyFileChange"
                  />
                  <p class="custom-domain-page__hint">
                    {{ t('custom_domain.cert_custom_hint_pem') }}
                  </p>
                  <p class="custom-domain-page__hint">
                    {{ t('custom_domain.cert_custom_hint_format') }}
                  </p>
                </div>
              </template>
            </div>
          </div>

          <div
            v-else-if="displayStep === 1 && current"
            class="custom-domain-page__card-body"
          >
            <div
              v-if="current.failedReason"
              class="custom-domain-page__inline-error"
            >
              {{ current.failedReason }}
            </div>

            <template v-if="showCnameGuide">
              <h3 class="custom-domain-page__cname-title">
                {{ t('custom_domain.cname_guide_title') }}
              </h3>
            </template>

            <table v-if="showCnameGuide" class="custom-domain-page__dns-table">
              <tbody>
                <tr>
                  <th>{{ t('custom_domain.cname_table_host') }}</th>
                  <td>
                    <code>{{ current.cnameHostRecord }}</code>
                  </td>
                </tr>
                <tr>
                  <th>{{ t('custom_domain.cname_table_type') }}</th>
                  <td>
                    <code>{{ current.cnameRecordType }}</code>
                  </td>
                </tr>
                <tr>
                  <th>{{ t('custom_domain.cname_table_value') }}</th>
                  <td>
                    <div class="custom-domain-page__record-cell">
                      <code>{{ current.cnameTarget }}</code>
                      <button
                        type="button"
                        class="custom-domain-page__copy-btn"
                        @click="copyCnameTarget"
                      >
                        {{ t('custom_domain.btn_copy') }}
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            <p
              v-if="showCnameGuide"
              class="custom-domain-page__hint custom-domain-page__hint--spaced"
            >
              {{ t('custom_domain.cname_verify_hint') }}
            </p>
          </div>

          <div v-else-if="current" class="custom-domain-page__card-body">
            <div class="custom-domain-page__result">
              <div class="custom-domain-page__success-mark">✓</div>
              <h3 class="custom-domain-page__result-title">
                {{ t('custom_domain.success_title') }}
              </h3>
              <div class="custom-domain-page__success-domain">
                <span class="custom-domain-page__success-domain-label">
                  {{ t('custom_domain.success_domain_label') }}
                </span>
                <code class="custom-domain-page__success-domain-value">
                  {{ current.aliasName }}
                </code>
              </div>
              <!--
              <p
                class="custom-domain-page__result-desc"
                v-html="t('custom_domain.success_desc')"
              />
              -->
            </div>
          </div>

          <div class="custom-domain-page__actions">
            <plv-button
              v-if="displayStep === 1"
              type="operate"
              class="custom-domain-page__secondary-btn"
              @click="goPrev"
            >
              {{ t('custom_domain.btn_prev') }}
            </plv-button>

            <cuplayer-button
              v-if="displayStep === 0"
              type="new"
              :loading="submitting"
              :disabled="!canProceedFromDomain"
              @click="handleNextFromDomain"
            >
              {{ t('custom_domain.btn_next') }}
            </cuplayer-button>

            <cuplayer-button
              v-else-if="displayStep === 1 && canSync"
              type="new"
              :loading="syncing"
              @click="handleSync"
            >
              {{ t('custom_domain.btn_verify') }}
            </cuplayer-button>

            <cuplayer-button
              v-else-if="displayStep === 1 && current?.status === 'failed'"
              type="new"
              :loading="retrying"
              @click="handleRetry"
            >
              {{ t('custom_domain.btn_retry') }}
            </cuplayer-button>

            <plv-button
              v-if="displayStep >= 1 && current"
              type="delete"
              class="custom-domain-page__delete-btn"
              @click="openDeleteConfirmDialog"
            >
              {{ t('custom_domain.btn_delete') }}
            </plv-button>
          </div>
        </section>
      </div>
    </secure-page-panel>

    <plv-dialog
      v-model="showDeleteConfirmDialog"
      :title="t('custom_domain.delete_dialog_title')"
      width="480px"
      append-to-body
    >
      <p class="custom-domain-page__delete-confirm-message">
        {{
          t('custom_domain.delete_confirm_message', {
            domain: current?.aliasName || ''
          })
        }}
      </p>
      <template #footer>
        <div class="custom-domain-page__delete-dialog-footer">
          <cuplayer-button
            type="cancel"
            @click="showDeleteConfirmDialog = false"
          >
            {{ t('custom_domain.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="delete"
            :loading="deleting"
            @click="confirmDelete"
          >
            {{ t('custom_domain.btn_delete_confirm') }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import {
  Button as PlvButton,
  Dialog as PlvDialog,
  Input as PlvInput,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import {
  deleteCustomDomainApi,
  retryCustomDomainApi,
  submitCustomDomainApi,
  syncCustomDomainApi,
  updateCustomDomainApi,
  type CustomDomainCurrent,
  type CustomDomainCertType
} from '@/apis/custom-domain';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import { useI18n } from '@/intl/i18n';
import { useCustomDomainStore } from '@/store/custom-domain';
import { customDomainSubmitErrorMessage } from '@/utils/customDomainSubmitErrorMessage';
import {
  canProceedCustomDomainForm,
  hasCustomDomainFormChanges,
  resolveUploadStateFromCurrent
} from '@/utils/customDomainFormState';
import {
  resolveCnameCheckHintKey,
  resolveCnameCheckHintTone
} from '@/utils/resolveCnameCheckHint';

/** 设为 false 可临时隐藏自有证书入口 */
const SHOW_CUSTOM_DOMAIN_CUSTOM_CERT = true;
const showCustomCertOption = SHOW_CUSTOM_DOMAIN_CUSTOM_CERT;

const { t } = useI18n();
const store = useCustomDomainStore();
const loading = ref(true);
const submitting = ref(false);
const syncing = ref(false);
const retrying = ref(false);
const deleting = ref(false);
const showDeleteConfirmDialog = ref(false);
const current = ref<CustomDomainCurrent | null>(null);
const displayStep = ref(0);
const certFileInputRef = ref<HTMLInputElement>();
const keyFileInputRef = ref<HTMLInputElement>();
const certReady = ref(false);
const keyReady = ref(false);
const certFileName = ref('');
const keyFileName = ref('');
let pollTimer: ReturnType<typeof setInterval> | null = null;

const form = reactive({
  aliasName: '',
  certType: 'platform' as CustomDomainCertType,
  certificatePem: '',
  privateKeyPem: ''
});

const stepItems = computed(() => [
  { key: 'domain', label: t('custom_domain.step_domain_info') },
  { key: 'cname', label: t('custom_domain.step_cname') },
  { key: 'done', label: t('custom_domain.step_done') }
]);

const currentStepIndex = computed(() => {
  if (!current.value) {
    return 0;
  }
  if (current.value.status === 'enabled') {
    return 2;
  }
  return 1;
});

const showCnameGuide = computed(() =>
  ['pending_cname', 'cname_verified', 'cert_deploying', 'failed'].includes(
    current.value?.status || ''
  )
);

const canSync = computed(() =>
  ['pending_cname', 'cname_verified', 'cert_deploying'].includes(
    current.value?.status || ''
  )
);

const shouldPoll = computed(() =>
  ['pending_cname', 'cname_verified', 'cert_deploying', 'draft'].includes(
    current.value?.status || ''
  )
);

const canProceedFromDomain = computed(() =>
  canProceedCustomDomainForm(
    form,
    { certReady: certReady.value, keyReady: keyReady.value },
    showCustomCertOption
  )
);

const hasDomainFormChanges = computed(() =>
  hasCustomDomainFormChanges(form, current.value)
);

watch(currentStepIndex, (index) => {
  displayStep.value = index;
});

watch(
  () => form.certType,
  (value, previous) => {
    if (value === 'platform') {
      form.certificatePem = '';
      form.privateKeyPem = '';
      certReady.value = false;
      keyReady.value = false;
      certFileName.value = '';
      keyFileName.value = '';
      return;
    }
    if (previous === 'platform' && value === 'custom') {
      certReady.value = false;
      keyReady.value = false;
      certFileName.value = '';
      keyFileName.value = '';
    }
  }
);

watch(current, (value) => {
  if (!value) {
    return;
  }
  form.aliasName = value.aliasName;
  form.certType = showCustomCertOption ? value.certType : 'platform';
  form.certificatePem = '';
  form.privateKeyPem = '';
  certFileName.value = '';
  keyFileName.value = '';
  const uploadState = resolveUploadStateFromCurrent(
    value,
    showCustomCertOption
  );
  certReady.value = uploadState.certReady;
  keyReady.value = uploadState.keyReady;
});

const stopPolling = () => {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
};

const applyCurrent = (value: CustomDomainCurrent | null) => {
  current.value = value;
  store.setCurrent(value);
};

const loadCurrent = async () => {
  loading.value = true;
  try {
    applyCurrent(await store.fetchCurrent());
  } finally {
    loading.value = false;
  }
};

const startPolling = () => {
  stopPolling();
  if (!shouldPoll.value) {
    return;
  }
  pollTimer = setInterval(async () => {
    try {
      applyCurrent(await store.fetchCurrent());
      if (!shouldPoll.value) {
        stopPolling();
      }
    } catch {
      // ignore polling errors
    }
  }, 30_000);
};

const triggerCertUpload = () => {
  certFileInputRef.value?.click();
};

const triggerKeyUpload = () => {
  keyFileInputRef.value?.click();
};

const onCertFileChange = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) {
    return;
  }
  form.certificatePem = await file.text();
  certReady.value = true;
  certFileName.value = file.name;
  (event.target as HTMLInputElement).value = '';
};

const onKeyFileChange = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) {
    return;
  }
  form.privateKeyPem = await file.text();
  keyReady.value = true;
  keyFileName.value = file.name;
  (event.target as HTMLInputElement).value = '';
};

const buildSubmitPayload = () => {
  const certType: CustomDomainCertType = showCustomCertOption
    ? form.certType
    : 'platform';
  return {
    aliasName: form.aliasName.trim(),
    certType,
    certificatePem:
      certType === 'custom' && form.certificatePem.trim()
        ? form.certificatePem
        : undefined,
    privateKeyPem:
      certType === 'custom' && form.privateKeyPem.trim()
        ? form.privateKeyPem
        : undefined
  };
};

const goPrev = () => {
  if (displayStep.value > 0) {
    displayStep.value -= 1;
  }
};

const copyCnameTarget = () => {
  const value = current.value?.cnameTarget;
  if (!value) {
    return;
  }
  navigator.clipboard.writeText(value).then(
    () => {
      Toast.success(t('custom_domain.toast_copy_ok'));
    },
    () => {
      Toast.error(t('custom_domain.toast_copy_fail'));
    }
  );
};

const handleSubmit = async () => {
  submitting.value = true;
  try {
    if (!canProceedFromDomain.value) {
      if (showCustomCertOption && form.certType === 'custom') {
        Toast.error(t('custom_domain.toast_upload_cert'));
      } else {
        Toast.error(t('custom_domain.toast_enter_domain'));
      }
      return;
    }
    applyCurrent(await submitCustomDomainApi(buildSubmitPayload()));
    displayStep.value = 1;
    Toast.success(t('custom_domain.toast_submit_ok'));
    startPolling();
  } catch (error: unknown) {
    Toast.error(customDomainSubmitErrorMessage(error, t));
  } finally {
    submitting.value = false;
  }
};

const handleUpdateConfig = async () => {
  submitting.value = true;
  try {
    if (!canProceedFromDomain.value) {
      Toast.error(t('custom_domain.toast_upload_cert'));
      return;
    }
    applyCurrent(await updateCustomDomainApi(buildSubmitPayload()));
    displayStep.value = 1;
    Toast.success(t('custom_domain.toast_update_ok'));
    startPolling();
  } catch (error: unknown) {
    Toast.error(customDomainSubmitErrorMessage(error, t));
  } finally {
    submitting.value = false;
  }
};

const handleNextFromDomain = async () => {
  if (submitting.value || !canProceedFromDomain.value) {
    return;
  }
  if (!current.value) {
    await handleSubmit();
    return;
  }
  if (!hasDomainFormChanges.value) {
    displayStep.value = 1;
    return;
  }
  await handleUpdateConfig();
};

const handleSync = async () => {
  syncing.value = true;
  try {
    const result = await syncCustomDomainApi();
    applyCurrent(result);
    const tone = resolveCnameCheckHintTone(result?.cnameCheckStatus);
    const hintKey = resolveCnameCheckHintKey(result?.cnameCheckStatus);
    const hintText =
      hintKey && result
        ? t(hintKey, { target: result.cnameTarget })
        : t('custom_domain.toast_sync_ok');
    if (tone === 'success') {
      Toast.success(hintText);
    } else if (tone === 'error') {
      Toast.error(hintText);
    } else if (tone === 'warning') {
      Toast.warning(hintText);
    } else {
      Toast.success(t('custom_domain.toast_sync_ok'));
    }
  } catch (error: unknown) {
    Toast.error(
      error instanceof Error
        ? error.message
        : t('custom_domain.toast_sync_fail')
    );
  } finally {
    syncing.value = false;
  }
};

const handleRetry = async () => {
  retrying.value = true;
  try {
    applyCurrent(await retryCustomDomainApi());
    Toast.success(t('custom_domain.toast_retry_ok'));
    startPolling();
  } catch (error: unknown) {
    Toast.error(
      error instanceof Error
        ? error.message
        : t('custom_domain.toast_retry_fail')
    );
  } finally {
    retrying.value = false;
  }
};

const openDeleteConfirmDialog = () => {
  showDeleteConfirmDialog.value = true;
};

const confirmDelete = async () => {
  if (deleting.value) {
    return;
  }
  deleting.value = true;
  try {
    await deleteCustomDomainApi();
    store.invalidate();
    current.value = null;
    displayStep.value = 0;
    form.aliasName = '';
    form.certType = 'platform';
    form.certificatePem = '';
    form.privateKeyPem = '';
    certReady.value = false;
    keyReady.value = false;
    certFileName.value = '';
    keyFileName.value = '';
    showDeleteConfirmDialog.value = false;
    Toast.success(t('custom_domain.toast_delete_ok'));
    stopPolling();
  } catch (error: unknown) {
    Toast.error(
      error instanceof Error
        ? error.message
        : t('custom_domain.toast_delete_fail')
    );
  } finally {
    deleting.value = false;
  }
};

onMounted(async () => {
  store.invalidate();
  await loadCurrent();
  startPolling();
});

onUnmounted(() => {
  stopPolling();
});
</script>

<style scoped lang="scss">
.custom-domain-page {
  height: 100%;
  overflow: auto;
  background: #F8FAFC;

  &__panel {
    min-width: 800px;
  }

  &__body {
    min-height: 320px;
  }

  &__steps {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    margin: 0 0 18px;
    background: #E7F5F3;
  }

  &__step {
    position: relative;
    min-height: 52px;
    padding: 0 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #172554;
    background: #E7F5F3;
    font-size: 16px;
    font-weight: 700;
    white-space: nowrap;

    &--active {
      background: #0F766E;
      color: #FFFFFF;
      z-index: 2;
    }

    &--done {
      background: #E7F5F3;
      color: #64748B;
      z-index: 3;
    }

    &--active:not(:last-child)::after,
    &--done:not(:last-child)::after {
      content: '';
      position: absolute;
      top: 0;
      right: -24px;
      width: 24px;
      height: 100%;
      background: inherit;
      clip-path: polygon(0 0, 100% 50%, 0 100%);
      z-index: 3;
    }

    &--active:not(:last-child) + .custom-domain-page__step,
    &--done + .custom-domain-page__step {
      padding-left: 34px;
    }
  }

  &__step-index::after {
    content: '.';
  }

  &__card {
    background: #FFFFFF;
    border: 1px solid #E7F5F3;
    border-radius: 8px;
  }

  &__card-body {
    padding: 20px;
  }

  &__form-grid {
    display: grid;
    grid-template-columns: 148px minmax(0, 1fr);
    gap: 18px 16px;
    align-items: start;
  }

  &__label {
    color: #172554;
    font-weight: 600;
    padding-top: 10px;
    font-size: 14px;
    line-height: 20px;

    &--required::before {
      content: '*';
      color: #DC2626;
      margin-right: 4px;
    }
  }

  &__cname-title {
    margin: 0 0 8px;
    color: #172554;
    font-size: 16px;
    font-weight: 600;
    line-height: 24px;
  }

  &__hint {
    margin: 6px 0 0;
    color: #64748B;
    font-size: 13px;
    line-height: 1.6;

    &--spaced {
      margin-top: 14px;
    }
  }

  &__inline-error {
    margin-bottom: 12px;
    color: #DC2626;
    font-size: 13px;
    line-height: 1.6;
  }

  &__radio-group {
    display: flex;
    gap: 24px;
    min-height: 40px;
    align-items: center;
  }

  &__radio-option {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-weight: 400;
    color: #172554;
    cursor: pointer;

    input {
      width: 16px;
      height: 16px;
      accent-color: #0F766E;
    }
  }

  &__cert-platform-only {
    min-height: 40px;
    display: flex;
    align-items: center;
    margin: 0;
    color: #172554;
    font-size: 14px;
    font-weight: 600;
  }

  &__upload-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 12px;
    max-width: 560px;
  }

  &__upload-cell {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  &__upload-name {
    color: #475569;
    font-size: 12px;
    line-height: 18px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__upload {
    height: 40px;
    border: 1px dashed #14B8A6;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #172554;
    background: #F8FAFC;
    cursor: pointer;
    font: inherit;
    font-size: 14px;

    &--selected {
      border-style: solid;
      border-color: #0F766E;
      color: #0F766E;
      background: #F1F5F9;
    }
  }

  &__hidden-input {
    display: none;
  }

  &__dns-table {
    width: 100%;
    border-collapse: collapse;
    border: 1px solid #E7F5F3;
    border-radius: 8px;
    overflow: hidden;

    th,
    td {
      padding: 12px 14px;
      border-bottom: 1px solid #E7F5F3;
      text-align: left;
      vertical-align: middle;
      font-size: 14px;
      line-height: 22px;
    }

    tr:last-child {
      th,
      td {
        border-bottom: 0;
      }
    }

    th {
      width: 150px;
      background: #f8fafc;
      color: #475569;
      font-weight: 600;
    }

    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      word-break: break-all;
    }
  }

  &__record-cell {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  &__copy-btn {
    height: 30px;
    border: 1px solid #E7F5F3;
    border-radius: 6px;
    background: #FFFFFF;
    color: #0F766E;
    padding: 0 10px;
    font: inherit;
    cursor: pointer;
    flex-shrink: 0;
  }

  &__result {
    display: grid;
    gap: 14px;
    text-align: center;
    padding: 24px 0 8px;
  }

  &__success-mark {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: #0F766E;
    color: #FFFFFF;
    display: grid;
    place-items: center;
    margin: 0 auto;
    font-size: 28px;
    font-weight: 700;
  }

  &__result-title {
    margin: 0;
    color: #172554;
    font-size: 22px;
    font-weight: 600;
    line-height: 1.35;
  }

  &__success-domain {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
    padding: 10px 16px;
    border: 1px solid #E7F5F3;
    border-radius: 8px;
    background: #F8FAFC;
    max-width: 100%;
  }

  &__success-domain-label {
    color: #115E59;
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
  }

  &__success-domain-value {
    color: #172554;
    font-size: 15px;
    font-weight: 600;
    line-height: 22px;
    word-break: break-all;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }

  &__result-desc {
    margin: 0 auto;
    max-width: 640px;
    color: #64748B;
    font-size: 14px;
    line-height: 1.7;

    :deep(a) {
      color: #0F766E;
      text-decoration: none;
    }
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    padding: 18px 20px;
    border-top: 1px solid #E7F5F3;
  }

  &__secondary-btn,
  &__delete-btn {
    height: 38px;
  }

  &__delete-confirm-message {
    margin: 0;
    color: #172554;
    font-size: 14px;
    line-height: 1.7;
  }

  &__delete-dialog-footer {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
  }

  :deep(.plv-input) {
    width: 100%;
  }
}
</style>
