<template>
  <Teleport to="body">
    <Transition name="form-dialog-fade">
      <div v-if="visible" class="form-dialog-overlay" @click="handleOverlayClick">
        <Transition name="form-dialog-slide">
          <div v-if="visible" class="form-dialog-sheet" @click.stop>
            <!-- Header -->
            <div class="form-dialog-header">
              <span class="form-dialog-back" @click="handleClose">
                <svg width="1em" height="1em" fill="currentColor" viewBox="0 0 24 24">
                  <g transform="matrix(0,-1,-1,0,48,48)">
                    <path d="M31.03803062,33.40816629L31.03813827,33.40804785L36.0000005,37.9188311L40.961863,33.40804785L40.96197,33.40816587Q41.072392,33.30778331,41.21158,33.25397164Q41.350771,33.20016003,41.5,33.20015997Q41.578776,33.20016003,41.656040000000004,33.21552873Q41.733303,33.23089743,41.806084,33.26104426Q41.878864,33.2911911,41.944365,33.33495736Q42.009867,33.37872374,42.065571,33.43442774Q42.121275,33.49013174,42.165041,33.55563277Q42.208807,33.62113374,42.238954,33.69391453Q42.269101,33.76669531,42.28447,33.84395897Q42.299839,33.921222642,42.29984,34Q42.29984,34.16901316,42.231465,34.32357812Q42.16309,34.4781431,42.038031000000004,34.59183365L42.038138000000004,34.59195215L36,40.0811687L29.96186173,34.59195215L29.96196938,34.59183371Q29.83690977,34.47814316,29.7685349,34.32357818Q29.70015997,34.16901319,29.70015997,34Q29.70016003,33.921222642,29.71552873,33.84395897Q29.73089743,33.76669531,29.76104426,33.69391453Q29.7911911,33.62113374,29.83495736,33.55563274Q29.87872374,33.49013174,29.93442774,33.43442774Q29.99013174,33.37872374,30.05563277,33.33495742Q30.12113374,33.2911911,30.19391453,33.26104426Q30.26669531,33.23089743,30.34395897,33.21552873Q30.421222642,33.20016003,30.5,33.20015997Q30.64922976,33.20015997,30.78841963,33.2539717Q30.9276095,33.30778348,31.03803062,33.40816629Z" />
                  </g>
                </svg>
              </span>
              <span class="form-dialog-title">{{ formTemplate?.name || t('formInfo') }}</span>
              <span class="form-dialog-close" @click="handleClose">
                <svg width="1em" height="1em" viewBox="0 0 24 24">
                  <path fill="currentColor" d="M6.99,18.30L5.70,17.01L10.71,12.00L5.70,6.99L6.99,5.70L12.00,10.71L17.02,5.70L18.31,7.00L13.30,12.00L18.30,17.01L17.01,18.30L12.00,13.30L6.99,18.30Z" />
                </svg>
              </span>
            </div>

            <!-- Rejected notice -->
            <div v-if="reviewNote" class="form-dialog-notice">
              <span class="notice-icon">!</span>
              <span class="notice-text">{{ reviewNote }}</span>
            </div>

            <!-- Body -->
            <div class="form-dialog-body">
              <div v-if="!formTemplate" class="form-dialog-loading">{{ t('loading') }}</div>
              <PwcFormWrap
                v-else
                ref="formWrapRef"
                :form-data="formData"
                :form-rules="formRules"
                :submit-action="handleSubmit"
              >
                <template v-for="field in formTemplate.fields" :key="field.fieldKey">
                  <!-- 地域拆成两行：省市区 + 详细地址，便于分别展示校验错误 -->
                  <template v-if="field.fieldType === 'region'">
                    <PwcFormItem
                      :form-field="field.fieldKey"
                      :label="field.fieldLabel"
                      :required="!!field.required"
                      class="form-field-item"
                    >
                      <PwcAreaPicker
                        v-model="formData[field.fieldKey]"
                        :placeholder="field.placeholder || t('chooseRegion')"
                        size="large"
                      />
                    </PwcFormItem>
                    <PwcFormItem
                      :form-field="regionDetailKey(field.fieldKey)"
                      :label="t('detailAddress')"
                      :required="!!field.required"
                      class="form-field-item form-field-item--region-detail"
                    >
                      <PwcInput
                        v-model="formData[regionDetailKey(field.fieldKey)]"
                        :placeholder="t('inputAddress')"
                        size="large"
                        class="detail-address-input"
                      />
                    </PwcFormItem>
                  </template>
                  <PwcFormItem
                    v-else
                    :form-field="field.fieldKey"
                    :label="field.fieldLabel"
                    :required="!!field.required"
                    class="form-field-item"
                  >
                    <!-- 单行文本：姓名/文本/邮箱/手机号 -->
                    <PwcInput
                      v-if="isTextLikeField(field.fieldType)"
                      v-model="formData[field.fieldKey]"
                      :placeholder="field.placeholder || t('inputPlaceholder', { label: field.fieldLabel })"
                      :type="field.fieldType === 'email' ? 'email' : 'text'"
                      size="large"
                    />

                    <!-- 多行文本 -->
                    <PwcInput
                      v-else-if="field.fieldType === 'textarea'"
                      v-model="formData[field.fieldKey]"
                      :placeholder="field.placeholder || t('inputPlaceholder', { label: field.fieldLabel })"
                      use-textarea
                      size="large"
                      :rows="6"
                    />

                    <!-- 单选 -->
                    <PwcRadioGroup
                      v-else-if="field.fieldType === 'radio' && field.options"
                      v-model="formData[field.fieldKey]"
                    >
                      <PwcRadio
                        v-for="(opt, i) in field.options"
                        :key="i"
                        :radio-value="opt"
                        :label="opt"
                      />
                    </PwcRadioGroup>

                    <!-- 多选 -->
                    <PwcCheckboxGroup
                      v-else-if="field.fieldType === 'checkbox' && field.options"
                      v-model="formData[field.fieldKey]"
                    >
                      <PwcCheckbox
                        v-for="(opt, i) in field.options"
                        :key="i"
                        :checkbox-value="opt"
                        :label="opt"
                      />
                    </PwcCheckboxGroup>

                    <!-- 图片上传（默认上传到腾讯云 COS，上传成功后为 CDN 地址） -->
                    <PwcImageUpload
                      v-else-if="field.fieldType === 'image'"
                      v-model="formData[field.fieldKey]"
                      :rid="rid"
                    />
                  </PwcFormItem>
                </template>

                <PwcFormItem class="submit-item">
                  <button
                    type="button"
                    class="pwc-button pwc-button--type-primary is-size-default is-square is-business-admin is-block"
                    :disabled="submitting"
                    @click="handleSubmitClick"
                  >
                    {{ submitting ? t('submitting') : t('submit') }}
                  </button>
                </PwcFormItem>
              </PwcFormWrap>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { reactive, watch, computed, ref } from 'vue'
import {
  PwcFormWrap,
  PwcFormItem,
  PwcInput,
  PwcAreaPicker,
  PwcRadioGroup,
  PwcRadio,
  PwcCheckboxGroup,
  PwcCheckbox,
  PwcImageUpload,
  type ValidatorRules,
} from '~/components/pwc'
import { loadAreaData, getSelectData } from '~/components/pwc/area-picker/utils'
import type { AreaData } from '~/components/pwc/area-picker/types'
import type { FormTemplate, FormFieldType } from '~/apis/types'
import { useToast } from '~/composables/useToast'

const props = defineProps<{
  visible: boolean
  /** 专栏 id，用于图片上传获取凭证 */
  rid?: string
  formTemplate?: FormTemplate
  lastFormData?: Record<string, any>
  reviewNote?: string
  submitting?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'submit', formData: Record<string, any>): void
  (e: 'close'): void
}>()

const toast = useToast()
const { t } = useAppI18n()
const formWrapRef = ref<InstanceType<typeof PwcFormWrap> | null>(null)

const REGION_DETAIL_SUFFIX = '_detail'
// 使用 any 以兼容 Pwc 组件 v-model（Input/AreaPicker/Radio/Checkbox/ImageUpload 的 value 类型不同）
const formData = reactive<Record<string, string | string[]>>({}) as Record<string, any>

function regionDetailKey(fieldKey: string): string {
  return fieldKey + REGION_DETAIL_SUFFIX
}

function isTextLikeField(fieldType: FormFieldType): boolean {
  return fieldType === 'name' || fieldType === 'text' || fieldType === 'email' || fieldType === 'phone'
}

function getInitialValue(fieldType: FormFieldType): string | string[] {
  switch (fieldType) {
    case 'region':
    case 'checkbox':
    case 'image':
      return []
    default:
      return ''
  }
}

function getRequiredValidationMessage(fieldType: FormFieldType, fieldLabel: string): string {
  switch (fieldType) {
    case 'region':
      return t('msgPleaseSelectRegion')
    case 'radio':
    case 'checkbox':
      return t('msgPleaseSelectLabel', { label: fieldLabel })
    case 'image':
      return t('msgPleaseUploadImage')
    default:
      return t('msgPleaseInputLabel', { label: fieldLabel })
  }
}

function initFormData() {
  const fields = props.formTemplate?.fields
  if (!fields) return

  fields.forEach((f) => {
    const prefill = props.lastFormData?.[f.fieldKey]
    if (prefill !== undefined) {
      formData[f.fieldKey] = prefill
    } else if (!(f.fieldKey in formData)) {
      formData[f.fieldKey] = getInitialValue(f.fieldType)
    }

    if (f.fieldType === 'region') {
      const detailKey = regionDetailKey(f.fieldKey)
      const prefillDetail = props.lastFormData?.[detailKey]
      if (prefillDetail !== undefined) {
        formData[detailKey] = prefillDetail
      } else if (!(detailKey in formData)) {
        formData[detailKey] = ''
      }
    }
  })
}

const formRules = computed<ValidatorRules>(() => {
  const rules: ValidatorRules = {}
  props.formTemplate?.fields?.forEach((f) => {
    if (f.required) {
      rules[f.fieldKey] = [
        {
          required: true,
          message: getRequiredValidationMessage(f.fieldType, f.fieldLabel),
          label: f.fieldLabel,
        },
      ]
      if (f.fieldType === 'region') {
        const dk = regionDetailKey(f.fieldKey)
        rules[dk] = [
          {
            required: true,
            message: t('inputAddress'),
            label: t('detailAddress'),
          },
        ]
      }
    }
  })
  return rules
})

watch(
  () => [props.formTemplate, props.visible],
  () => {
    if (props.visible) {
      initFormData()
    }
  },
  { immediate: true, deep: true }
)

/**
 * 构造提交数据：地域字段为 [省名, 市名, 区名, 详细地址]，其余字段原样
 * @param areaData 省市区数据，用于将 region 的 code 转为 name；未传则 region 仍为 code 数组
 */
function buildSubmitData(areaData: AreaData[] | null): Record<string, unknown> {
  const result: Record<string, any> = {}
  props.formTemplate?.fields?.forEach((f) => {
    if (f.fieldType === 'region') {
      const regionCodes = (formData[f.fieldKey] as string[]) || []
      const detail = formData[regionDetailKey(f.fieldKey)] as string
      const names = areaData?.length
        ? getSelectData(regionCodes, areaData).map((i) => i.name)
        : regionCodes
      result[f.fieldKey] = [...names, detail || '']
    } else {
      result[f.fieldKey] = formData[f.fieldKey]
    }
  })
  return result
}

function handleSubmit(): Promise<void> {
  return loadAreaData()
    .then((areaData) => {
      const data = buildSubmitData(areaData)
      emit('submit', data)
    })
}

async function handleSubmitClick() {
  const wrap = formWrapRef.value
  if (!wrap || props.submitting) return
  try {
    await wrap.validateCurrentForm()
  } catch (e) {
    const message = (e as Error)?.message || t('completeRequired')
    toast.error(message)
    return
  }
  await wrap.submitForm()
}

function handleClose() {
  emit('update:visible', false)
  emit('close')
}

function handleOverlayClick() {
  handleClose()
}

</script>

<style lang="scss" scoped>
.form-dialog-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 1000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.form-dialog-sheet {
  width: 100%;
  max-height: 85vh;
  background: #f7f8f9;
  border-radius: 16px 16px 0 0;
  box-shadow: 0 -2px 12px rgba(0, 0, 0, 0.08);
  display: flex;
  flex-direction: column;
  overflow: hidden;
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
    background: #f0f0f0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    color: #666;
    cursor: pointer;
    line-height: 1;
    flex-shrink: 0;
  }

  .form-dialog-title {
    flex: 1;
    text-align: center;
    font-size: 16px;
    font-weight: 600;
    color: #333;
  }

  .form-dialog-close {
    width: 26px;
    height: 26px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    color: #999;
    cursor: pointer;
    flex-shrink: 0;
  }
}

.form-dialog-notice {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 14px 8px;
  padding: 10px 12px;
  background: #fff3f0;
  border-radius: 8px;
  flex-shrink: 0;

  .notice-icon {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #ff4d4f;
    color: #fff;
    font-size: 12px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    line-height: 1;
  }

  .notice-text {
    font-size: 13px;
    color: #ff4d4f;
    line-height: 1.5;
  }
}

.form-dialog-loading {
  padding: 24px;
  text-align: center;
  font-size: 14px;
  color: #666;
}

.form-dialog-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px 14px;
  background: #fff;
  margin: 0 10px;
  border-radius: 10px 10px 0 0;

  &::-webkit-scrollbar {
    width: 3px;
  }

  &::-webkit-scrollbar-thumb {
    background: #e0e0e0;
    border-radius: 2px;
  }
}

.form-field-item {
  margin-bottom: 12px;
}

.form-field-item--region-detail {
  margin-top: -4px;
}

.detail-address-input {
  margin-top: 0;
}

.submit-item {
  margin-top: 8px;
  margin-bottom: 0;
  padding-bottom: constant(safe-area-inset-bottom);
  padding-bottom: env(safe-area-inset-bottom);

  .pwc-button {
    padding: 8px 16px;
    font-size: 14px;
    border-radius: 6px;
    border: none;
    background: #1890ff;
    color: #fff;
    cursor: pointer;
    width: 100%;
    display: block;
  }
  .pwc-button:hover:not(:disabled) {
    background: #40a9ff;
  }
  .pwc-button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
}

// Transitions
.form-dialog-fade-enter-active,
.form-dialog-fade-leave-active {
  transition: opacity 0.3s ease;
}

.form-dialog-fade-enter-from,
.form-dialog-fade-leave-to {
  opacity: 0;
}

.form-dialog-slide-enter-active,
.form-dialog-slide-leave-active {
  transition: transform 0.3s ease;
}

.form-dialog-slide-enter-from,
.form-dialog-slide-leave-to {
  transform: translateY(100%);
}

@media (min-width: 768px) {
  .form-dialog-overlay {
    align-items: center;
    padding: 24px;
  }

  .form-dialog-sheet {
    width: min(720px, 100%);
    max-height: min(88vh, 900px);
    border-radius: 16px;
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.2);
  }

  .form-dialog-header {
    padding: 18px 20px 14px;

    .form-dialog-title {
      font-size: 18px;
    }
  }

  .form-dialog-notice {
    margin: 0 20px 12px;
  }

  .form-dialog-body {
    margin: 0 14px 14px;
    border-radius: 10px;
    padding: 14px 16px;
  }

  .submit-item {
    padding-bottom: 0;
  }

  .form-dialog-slide-enter-from,
  .form-dialog-slide-leave-to {
    transform: translateY(24px) scale(0.98);
  }
}
</style>
