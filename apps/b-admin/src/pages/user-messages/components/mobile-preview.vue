<template>
  <div class="mobile-preview-wrapper">
    <div class="mobile-frame">
      <div class="mobile-form-dialog">
        <div class="form-dialog-header">
          <span class="form-dialog-back">
            <pwc-icon-left />
          </span>
          <span class="form-dialog-title">
            {{ formName || t('user_messages_create.preview_default_name') }}
          </span>
          <span class="form-dialog-close">
            <pwc-icon-close />
          </span>
        </div>
        <div class="form-dialog-body">
          <pwc-form-wrap
            :form-data="formData"
            :form-rules="formRules"
            :submit-action="submitForm"
          >
            <pwc-form-item
              v-for="field in fields"
              :key="field.fieldKey"
              :form-field="field.fieldKey"
              :label="field.fieldLabel"
              :required="!!field.required"
              class="preview-field"
            >
              <!-- 单行文本类：姓名/文本/邮箱/手机号 -->
              <pwc-input
                v-if="
                  field.fieldType === 'name' ||
                  field.fieldType === 'text' ||
                  field.fieldType === 'email' ||
                  field.fieldType === 'phone'
                "
                v-model="formData[field.fieldKey]"
                :placeholder="
                  field.placeholder ||
                  t('user_messages_create.preview_placeholder_input', {
                    label: field.fieldLabel
                  })
                "
                :type="field.fieldType === 'email' ? 'email' : 'text'"
                size="small"
              />

              <!-- 多行文本 -->
              <pwc-input
                v-else-if="field.fieldType === 'textarea'"
                v-model="formData[field.fieldKey]"
                :placeholder="
                  field.placeholder ||
                  t('user_messages_create.preview_placeholder_input', {
                    label: field.fieldLabel
                  })
                "
                use-textarea
                size="small"
              />

              <!-- 地域 + 详细地址 -->
              <template v-else-if="field.fieldType === 'region'">
                <pwc-area-picker
                  v-model="formData[field.fieldKey]"
                  :placeholder="
                    field.placeholder ||
                    t('user_messages_create.preview_placeholder_region')
                  "
                  size="small"
                />
                <pwc-input
                  v-model="formData[regionDetailKey(field.fieldKey)]"
                  :placeholder="
                    t('user_messages_create.preview_placeholder_detail')
                  "
                  size="small"
                  class="preview-detail-address"
                />
              </template>

              <!-- 单选 -->
              <pwc-radio-group
                v-else-if="field.fieldType === 'radio' && field.options"
                v-model="formData[field.fieldKey]"
              >
                <pwc-radio
                  v-for="(opt, i) in field.options"
                  :key="i"
                  :radio-value="opt"
                  :label="opt"
                />
              </pwc-radio-group>

              <!-- 多选 -->
              <pwc-checkbox-group
                v-else-if="field.fieldType === 'checkbox' && field.options"
                v-model="formData[field.fieldKey]"
              >
                <pwc-checkbox
                  v-for="(opt, i) in field.options"
                  :key="i"
                  :checkbox-value="opt"
                  :label="opt"
                />
              </pwc-checkbox-group>

              <!-- 图片 -->
              <pwc-image-upload
                v-else-if="field.fieldType === 'image'"
                v-model="formData[field.fieldKey]"
                :custom-upload="mockImageUpload"
              />
            </pwc-form-item>

            <pwc-form-item class="preview-submit-item">
              <pwc-form-submit-button
                block
                :text="t('user_messages_create.preview_submit')"
              />
            </pwc-form-item>
          </pwc-form-wrap>
        </div>
      </div>
    </div>
    <div class="preview-tip">{{ t('user_messages_create.preview_tip') }}</div>
  </div>
</template>

<script setup lang="ts">
import { reactive, watch, set, computed } from 'vue';
import {
  PwcFormWrap,
  PwcFormItem,
  PwcFormSubmitButton,
  PwcInput,
  PwcAreaPicker,
  PwcRadioGroup,
  PwcRadio,
  PwcCheckboxGroup,
  PwcCheckbox,
  PwcImageUpload,
  PwcIconLeft,
  PwcIconClose,
  useToast,
  type ValidatorRules
} from '@polyv/vue-components';
import type { FormField, FormFieldType } from '@/types/column-form-template';
import { useI18n } from '@/intl/i18n';

const props = defineProps<{
  formName?: string;
  fields: FormField[];
}>();

const { toast } = useToast();
const { t } = useI18n();

const formData = reactive<Record<string, string | string[]>>({});

function getInitialValue(fieldType: FormFieldType): string | string[] {
  switch (fieldType) {
    case 'region':
    case 'checkbox':
    case 'image':
      return [];
    case 'radio':
      return '';
    default:
      return '';
  }
}

const REGION_DETAIL_SUFFIX = '_detail';

function regionDetailKey(fieldKey: string): string {
  return fieldKey + REGION_DETAIL_SUFFIX;
}

function initFormData() {
  props.fields.forEach((f) => {
    if (!(f.fieldKey in formData)) {
      set(formData, f.fieldKey, getInitialValue(f.fieldType));
    }
    if (f.fieldType === 'region') {
      const detailKey = regionDetailKey(f.fieldKey);
      if (!(detailKey in formData)) {
        set(formData, detailKey, '');
      }
    }
  });
}

watch(
  () => props.fields,
  () => {
    initFormData();
  },
  { immediate: true, deep: true }
);

function getRequiredMessage(
  fieldType: FormFieldType,
  fieldLabel: string
): string {
  switch (fieldType) {
    case 'region':
      return t('user_messages_create.rule_select_region');
    case 'radio':
    case 'checkbox':
      return t('user_messages_create.rule_select_field', { label: fieldLabel });
    case 'image':
      return t('user_messages_create.rule_upload_image');
    default:
      return t('user_messages_create.rule_input_field', { label: fieldLabel });
  }
}

const formRules = computed<ValidatorRules>(() => {
  const rules: ValidatorRules = {};
  props.fields.forEach((f) => {
    if (f.required) {
      rules[f.fieldKey] = [
        {
          required: true,
          message: t('user_messages_create.rule_message', {
            action: getRequiredMessage(f.fieldType, f.fieldLabel)
          })
        }
      ];
    }
  });
  return rules;
});

/** 预览用：模拟上传返回占位图 */
function mockImageUpload(): Promise<string> {
  return Promise.resolve(
    'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="80" height="80"%3E%3Crect fill="%23f0f0f0" width="80" height="80"/%3E%3Ctext x="50%25" y="50%25" fill="%23999" text-anchor="middle" dy=".3em" font-size="12"%3E预览%3C/text%3E%3C/svg%3E'
  );
}

function submitForm(): Promise<void> {
  return new Promise((resolve) => {
    props.fields.forEach((f) => {
      set(formData, f.fieldKey, getInitialValue(f.fieldType));
      if (f.fieldType === 'region') {
        set(formData, regionDetailKey(f.fieldKey), '');
      }
    });
    toast.success(t('user_messages_create.preview_submit_ok'));
    resolve();
  });
}
</script>

<style lang="scss" scoped>
.mobile-preview-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 56px 100px 0 0;
}

// 608×1308 → 显示 280px 宽，高度 ≈ 602px
.mobile-frame {
  width: 300px;
  height: 650px;
  background-image: url('@/assets/images/user-messages/mobile-preview.png');
  background-size: 100% 100%;
  background-repeat: no-repeat;
  border-radius: 20px;
  position: relative;
  overflow: hidden;
}

// 表单对话框绝对定位，从图片约44%处开始，覆盖图中静态表单区域
.mobile-form-dialog {
  position: absolute;
  top: 200px;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  background: #F8FAFC;
  border-radius: 16px 16px 0 0;
  box-shadow: 0 -2px 12px rgba(11, 18, 32, 0.08);
  overflow: hidden;
  margin: 0 2px 20px 2px;
}

.form-dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 14px 12px;
  flex-shrink: 0;

  .form-dialog-back {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: #F1F5F9;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    color: #475569;
    cursor: pointer;
    line-height: 1;
    flex-shrink: 0;
  }

  .form-dialog-title {
    flex: 1;
    text-align: center;
    font-size: 14px;
    font-weight: 600;
    color: #172554;
  }

  .form-dialog-close {
    width: 26px;
    height: 26px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    color: #64748B;
    cursor: pointer;
    flex-shrink: 0;
  }
}

.form-dialog-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px 14px;
  background-color: #FFFFFF;
  margin: 0 10px;
  border-radius: 9.6px 9.6px 0 0;

  &::-webkit-scrollbar {
    width: 3px;
  }

  &::-webkit-scrollbar-thumb {
    background: #E2E8F0;
    border-radius: 2px;
  }
}

.preview-field {
  margin-bottom: 12px;
}

.preview-detail-address {
  margin-top: 8px;
}

.preview-submit-item {
  margin-top: 8px;
  margin-bottom: 0;
}

.preview-field-label {
  font-size: 11px;
  color: #475569;
  margin-bottom: 5px;
  display: flex;
  align-items: center;
  gap: 2px;

  .required-star {
    color: #DC2626;
    font-size: 12px;
    line-height: 1;
    flex-shrink: 0;
  }
}

.preview-phone-pwc {
  width: 100%;
  font-size: 11px;

  .phone-prefix {
    font-size: 11px;
    color: #172554;
    white-space: nowrap;
  }
}

.preview-input {
  width: 100%;
  background: #FFFFFF;
  border: none;
  border-radius: 8px;
  padding: 9px 12px;
  font-size: 11px;
  color: #172554;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.2s;
  background: #F8FAFC;

  &::placeholder {
    color: #64748B;
  }

  &:focus {
    border-color: #0F766E;
  }
}

.preview-textarea {
  width: 100%;
  background: #FFFFFF;
  border: 1px solid #F1F5F9;
  border-radius: 8px;
  padding: 9px 12px;
  font-size: 11px;
  color: #172554;
  outline: none;
  resize: none;
  min-height: 52px;
  box-sizing: border-box;
  font-family: inherit;
  transition: border-color 0.2s;

  &::placeholder {
    color: #64748B;
  }

  &:focus {
    border-color: #0F766E;
  }
}

.preview-region {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #FFFFFF;
  border: 1px solid #F1F5F9;
  border-radius: 8px;
  padding: 9px 12px;
  cursor: pointer;

  .region-text {
    font-size: 11px;
    color: #64748B;
  }

  &.selected .region-text {
    color: #172554;
  }

  .region-arrow {
    font-size: 10px;
    color: #64748B;
  }
}

.preview-options {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .preview-option-item {
    display: flex;
    align-items: center;
    gap: 8px;
    background: #F8FAFC;
    border-radius: 8px;
    padding: 9px 12px;
    font-size: 11px;
    color: #172554;
    cursor: pointer;
    transition: all 0.15s;

    &:active {
      opacity: 0.85;
    }

    &.selected {
      background: #0F766E;
      color: #FFFFFF;

      .option-icon {
        border-color: rgba(255, 255, 255, 0.6);
      }

      .radio-dot {
        background: #FFFFFF;
      }

      .check-mark {
        color: #0F766E;
      }
    }

    .option-label {
      line-height: 1.4;
      flex: 1;
    }
  }
}

.option-icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}

.radio-icon {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1.5px solid #E2E8F0;
  background: #FFFFFF;

  &.checked {
    border-color: #FFFFFF;
    background: transparent;
  }

  .radio-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #0F766E;
  }
}

.checkbox-icon {
  width: 14px;
  height: 14px;
  border-radius: 3px;
  border: 1.5px solid #E2E8F0;
  background: #FFFFFF;

  &.checked {
    border-color: #FFFFFF;
    background: rgba(255, 255, 255, 0.25);
  }

  .check-mark {
    font-size: 9px;
    color: #FFFFFF;
    line-height: 1;
    font-weight: 700;
  }
}

.preview-image-upload {
  .image-upload-box {
    width: 52px;
    height: 52px;
    background: #F8FAFC;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px dashed #E2E8F0;
    cursor: pointer;
    transition: border-color 0.2s;

    &:hover {
      border-color: #0F766E;
    }

    .upload-icon {
      font-size: 20px;
      color: #E2E8F0;
      line-height: 1;
    }
  }
}

.form-dialog-footer {
  padding: 8px 14px 16px;
  flex-shrink: 0;
  background-color: #FFFFFF;

  .submit-btn {
    background: linear-gradient(90deg, #C2410C 0%, #B4400F 100%);
    color: #FFFFFF;
    text-align: center;
    padding: 10px;
    border-radius: 24px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: opacity 0.2s;

    &:active {
      opacity: 0.85;
    }
  }
}

.preview-tip {
  margin-top: 12px;
  font-size: 12px;
  color: #64748B;
  text-align: center;
}
</style>
