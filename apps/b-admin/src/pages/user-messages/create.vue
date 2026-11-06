<template>
  <div class="user-messages-create-page">
    <secure-page-panel>
      <page-section-header>
        <template #title>
          <cuplayer-breadcrumb />
        </template>
      </page-section-header>
      <div class="page-body">
        <div class="form-side">
          <div v-loading="loading" class="form-container">
            <div class="section-title">
              {{ t('user_messages_create.section_basic') }}
            </div>
            <div class="form-row">
              <label class="form-label required">
                {{ t('user_messages_create.field_form_name') }}
              </label>
              <pwc-input
                v-model="formData.name"
                :placeholder="t('user_messages_create.placeholder_form_name')"
                :maxlength="30"
                :show-length-limit="true"
                class="name-input"
                show-word-limit
              />
            </div>

            <div class="section-title" style="margin-top: 24px">
              {{ t('user_messages_create.section_config') }}
            </div>
            <div class="form-row">
              <label class="form-label required">
                {{ t('user_messages_create.field_info_collection') }}
              </label>
            </div>

            <div class="fields-list">
              <div
                v-for="(field, index) in formData.fields"
                :key="field.fieldKey"
                class="field-wrapper"
                draggable="true"
                @dragstart="handleDragStart(index)"
                @dragover.prevent="handleDragOver(index)"
                @drop="handleDrop(index)"
                @dragend="dragIndex = -1"
              >
                <form-field-item
                  :field="field"
                  @update="handleFieldUpdate(index, $event)"
                  @copy="handleCopyField(index)"
                  @delete="handleDeleteField(index)"
                />
              </div>
            </div>

            <div ref="addFieldSectionRef" class="add-field-section">
              <cuplayer-button
                type="operate"
                class="add-field-btn"
                @click="showFieldSelector = !showFieldSelector"
              >
                <pwc-icon-add class="add-icon" />
                {{ t('user_messages_create.btn_add_field') }}
              </cuplayer-button>
              <div v-show="showFieldSelector" class="field-selector-panel">
                <field-type-selector
                  :existing-types="existingUniqueTypes"
                  @select="handleAddField"
                />
              </div>
            </div>

            <div class="action-buttons">
              <cuplayer-button
                type="new"
                :loading="submitting"
                @click="handleSave"
              >
                {{ t('user_messages_create.btn_save') }}
              </cuplayer-button>
              <cuplayer-button type="cancel" @click="handleCancel">
                {{ t('user_messages_create.btn_cancel') }}
              </cuplayer-button>
            </div>
          </div>
        </div>

        <div
          :class="['preview-side', { 'preview-side--collapsed': !showPreview }]"
        >
          <!-- <div class="preview-toggle" @click="showPreview = !showPreview">
          {{ showPreview ? '收起预览' : '展开预览' }}
          <span class="toggle-arrow">{{ showPreview ? '›' : '‹' }}</span>
        </div> -->
          <mobile-preview
            v-if="showPreview"
            :form-name="formData.name"
            :fields="formData.fields"
          />
        </div>
      </div>
    </secure-page-panel>
  </div>
</template>

<script setup lang="ts">
import {
  ref,
  reactive,
  computed,
  watch,
  onMounted,
  onBeforeUnmount
} from 'vue';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import { PwcIconAdd, PwcInput } from '@polyv/vue-components';
import CuplayerBreadcrumb from '@/components/breadcrumb.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import FieldTypeSelector from './components/field-type-selector.vue';
import FormFieldItem from './components/form-field-item.vue';
import MobilePreview from './components/mobile-preview.vue';
import {
  createFormTemplateApi,
  updateFormTemplateApi,
  getFormTemplateDetailApi
} from '@/apis/column-form-template';
import {
  UNIQUE_FIELD_TYPES,
  type FormField,
  type FormFieldType
} from '@/types/column-form-template';
import { useRouter, useRoute } from '@/hooks/use-router';
import { useI18n } from '@/intl/i18n';
import { localizeFormFields } from './localize-form-field';

const router = useRouter();
const route = useRoute();
const { t } = useI18n();

const isEditMode = computed(() => !!route.params.id);
const templateId = computed(() =>
  route.params.id ? Number(route.params.id) : null
);

const loading = ref(false);
const submitting = ref(false);
const showFieldSelector = ref(false);
const showPreview = ref(true);
const dragIndex = ref(-1);
const addFieldSectionRef = ref<HTMLElement | null>(null);

const formData = reactive<{
  name: string;
  description: string;
  fields: FormField[];
}>({
  name: '',
  description: '',
  fields: []
});

let fieldCounter = 0;

const existingUniqueTypes = computed(() =>
  formData.fields
    .map((f) => f.fieldType)
    .filter((t) => UNIQUE_FIELD_TYPES.includes(t))
);

function generateFieldKey(type: FormFieldType): string {
  fieldCounter++;
  return `${type}_${Date.now()}_${fieldCounter}`;
}

function createDefaultField(type: FormFieldType): FormField {
  const typeLabel = t(`user_messages_create.field_type_${type}`);
  const field: FormField = {
    fieldKey: generateFieldKey(type),
    fieldLabel: typeLabel,
    fieldType: type,
    required: false
  };

  if (type === 'radio' || type === 'checkbox') {
    field.options = [
      t('user_messages_create.default_option', { index: 1 }),
      t('user_messages_create.default_option', { index: 2 })
    ];
  }

  if (type === 'text' || type === 'name') {
    field.maxLength = 20;
  }

  if (type === 'textarea') {
    field.maxLength = 500;
  }

  if (type === 'region') {
    field.placeholder = t('user_messages_create.preview_placeholder_region');
  } else if (
    type === 'name' ||
    type === 'text' ||
    type === 'textarea' ||
    type === 'phone' ||
    type === 'email'
  ) {
    field.placeholder = t('user_messages_create.preview_placeholder_input', {
      label: typeLabel
    });
  }

  return field;
}

function resetFormForCreate() {
  formData.name = '';
  formData.description = '';
  formData.fields = [createDefaultField('name'), createDefaultField('phone')];
}

function handleAddField(type: FormFieldType) {
  const field = createDefaultField(type);
  formData.fields.push(field);
  showFieldSelector.value = false;
}

function handleFieldUpdate(index: number, updated: FormField) {
  formData.fields.splice(index, 1, { ...updated });
}

function handleCopyField(index: number) {
  const original = formData.fields[index];
  if (UNIQUE_FIELD_TYPES.includes(original.fieldType)) {
    Toast.warning(
      t('user_messages_create.toast_unique_type', {
        type: t(`user_messages_create.field_type_${original.fieldType}`)
      })
    );
    return;
  }
  const copy: FormField = {
    ...JSON.parse(JSON.stringify(original)),
    fieldKey: generateFieldKey(original.fieldType)
  };
  formData.fields.splice(index + 1, 0, copy);
}

function handleDeleteField(index: number) {
  formData.fields.splice(index, 1);
}

function handleDragStart(index: number) {
  dragIndex.value = index;
}

function handleDragOver(index: number) {
  // handled by prevent default
}

function handleDrop(targetIndex: number) {
  if (dragIndex.value === -1 || dragIndex.value === targetIndex) return;
  const item = formData.fields.splice(dragIndex.value, 1)[0];
  formData.fields.splice(targetIndex, 0, item);
  dragIndex.value = -1;
}

async function loadDetail() {
  if (!templateId.value) return;
  loading.value = true;
  try {
    const res = await getFormTemplateDetailApi(templateId.value);
    const tpl = res.template;
    formData.name = tpl.name;
    formData.description = tpl.description || '';
    formData.fields = localizeFormFields(tpl.fields || [], t);
  } catch {
    Toast.error(t('user_messages_create.toast_load_fail'));
  } finally {
    loading.value = false;
  }
}

async function handleSave() {
  if (!formData.name.trim()) {
    Toast.warning(t('user_messages_create.toast_name_required'));
    return;
  }
  if (!formData.fields.length) {
    Toast.warning(t('user_messages_create.toast_field_required'));
    return;
  }
  if (formData.fields.some((field) => !field.fieldLabel.trim())) {
    Toast.warning(t('user_messages_create.toast_field_label_required'));
    return;
  }
  const hasBlankOption = formData.fields.some(
    (field) =>
      (field.fieldType === 'radio' || field.fieldType === 'checkbox') &&
      field.options?.some((option) => !option.trim())
  );
  if (hasBlankOption) {
    Toast.warning(t('user_messages_create.toast_option_required'));
    return;
  }

  submitting.value = true;
  try {
    const payload = {
      name: formData.name,
      description: formData.description,
      fields: formData.fields
    };

    if (isEditMode.value && templateId.value) {
      await updateFormTemplateApi(templateId.value, payload);
      Toast.success(t('user_messages_create.toast_update_ok'));
    } else {
      await createFormTemplateApi(payload);
      Toast.success(t('user_messages_create.toast_create_ok'));
    }
    router.push('/secure/user-messages');
  } catch (err: any) {
    Toast.error(
      err?.message ||
        (isEditMode.value
          ? t('user_messages_create.toast_update_fail')
          : t('user_messages_create.toast_create_fail'))
    );
  } finally {
    submitting.value = false;
  }
}

function handleCancel() {
  router.push('/secure/user-messages');
}

function handleClickOutside(e: MouseEvent) {
  if (
    showFieldSelector.value &&
    addFieldSectionRef.value &&
    !addFieldSectionRef.value.contains(e.target as Node)
  ) {
    showFieldSelector.value = false;
  }
}

watch(
  templateId,
  (id) => {
    if (id != null) {
      loadDetail();
    } else {
      resetFormForCreate();
    }
  },
  { immediate: true }
);

onMounted(() => {
  document.addEventListener('click', handleClickOutside);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside);
});
</script>

<style lang="scss" scoped>
.user-messages-create-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: #F8FAFC;
}

.page-body {
  position: relative;
  flex: 1;
  overflow: hidden;
  background-color: #FFFFFF;
}

.form-side {
  width: 100%;
  height: 100%;
  background: #FFFFFF;
  border-radius: 4px;
  padding: 24px;
  overflow-y: auto;
}

.form-container {
  max-width: 700px;
}

.section-title {
  font-size: 16px;
  font-weight: 500;
  color: #172554;
  margin-bottom: 20px;
  padding-left: 10px;
  border-left: 4px solid #0F766E;
  line-height: 1;
}

.form-row {
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  gap: 12px;

  .form-label {
    font-size: 14px;
    color: #172554;
    white-space: nowrap;
    min-width: 72px;
    text-align: right;

    &.required::before {
      content: '*';
      color: #DC2626;
      margin-right: 4px;
    }
  }

  .name-input {
    flex: 1;
    max-width: 440px;
  }
}

.fields-list {
  margin-left: 84px;
}

.field-wrapper {
  cursor: move;
  .form-field-item {
    background: rgba(11, 18, 32, 0.04);
    border: none;
  }

  &[draggable='true'] {
    &:active {
      opacity: 0.6;
    }
  }
}

.add-field-section {
  margin-left: 84px;
  margin-top: 8px;
  position: relative;
  display: inline-block;

  .add-field-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: #0F766E;
    border: 1px dashed #0F766E;

    .add-icon {
      font-size: 14px;
    }
  }

  .field-selector-panel {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    z-index: 100;
    background: #FFFFFF;
    border: 1px solid #F1F5F9;
    border-radius: 8px;
    box-shadow: 0 4px 16px rgba(11, 18, 32, 0.1);
    min-width: 420px;
  }
}

.action-buttons {
  margin-top: 24px;
  display: flex;
  gap: 12px;
  margin-left: 84px;

  button {
    min-width: 100px;
  }
}

.preview-side {
  position: absolute;
  right: 0;
  top: 0;
  bottom: 0;
  width: 320px;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none; /* 不阻挡表单区域点击 */
  transition: width 0.2s ease;
}

.preview-side > * {
  pointer-events: auto; /* 预览内部可点击 */
}

.preview-side--collapsed {
  width: 0;
  overflow: hidden;
}

.preview-toggle {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  writing-mode: vertical-rl;
  background: #FFFFFF;
  padding: 12px 6px;
  border-radius: 4px 0 0 4px;
  cursor: pointer;
  font-size: 12px;
  color: #475569;
  box-shadow: -2px 0 8px rgba(11, 18, 32, 0.06);
  z-index: 1;

  .toggle-arrow {
    display: block;
    text-align: center;
    margin-top: 4px;
  }
}

@media (width < 1080px) {
  .preview-side {
    display: none;
  }

  .form-container {
    max-width: 700px;
  }

  .form-side {
    padding-right: 24px;
  }
}

@media (width < 720px) {
  .form-side {
    padding: 16px;
  }

  .fields-list,
  .add-field-section,
  .action-buttons {
    margin-left: 0;
  }

  .form-row {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;

    .form-label {
      min-width: 0;
      text-align: left;
    }

    .name-input {
      width: 100%;
    }
  }
}
</style>
