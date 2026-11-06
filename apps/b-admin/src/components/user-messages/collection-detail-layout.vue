<template>
  <div class="collection-detail-layout">
    <div v-loading="loading" class="user-card">
      <div class="user-profile">
        <img class="avatar" :src="viewer?.avatar || defaultAvatar" alt="" />
        <div class="user-meta">
          <div class="name-row">
            <span class="nickname">
              {{ viewer?.realName || viewer?.nickname || '-' }}
            </span>
            <plv-icon v-if="showGenderIcon" name="male" class="gender-icon" />
            <span
              v-if="typeof status === 'number'"
              class="status-tag"
              :style="{
                color: getStatusColor(status),
                background: getStatusBg(status)
              }"
            >
              {{ getStatusLabel(status) }}
            </span>
          </div>
          <div class="form-name">
            {{ t('user_messages_review.form_name_label')
            }}{{ formTemplate?.name || '-' }}
          </div>
        </div>
      </div>
    </div>

    <div v-loading="loading" class="collection-info-card">
      <div class="section-title">
        {{ t('user_messages_review.section_collected') }}
      </div>
      <div v-if="formTemplate?.fields?.length" class="fields-list">
        <!-- 姓名、手机号码、地址同一行 -->
        <template v-if="inlineFields.length">
          <div class="field-row field-row-inline">
            <div
              v-for="field in inlineFields"
              :key="field.fieldKey"
              class="inline-field"
            >
              <span class="field-label">{{ field.fieldLabel }}</span>
              <span class="field-value">
                <template v-if="field.fieldType === 'checkbox'">
                  {{ formatArrayValue(getFieldValue(field.fieldKey)) }}
                </template>
                <template v-else-if="field.fieldType === 'region'">
                  <span
                    v-for="(line, i) in getRegionLines(
                      getFieldValue(field.fieldKey)
                    )"
                    :key="field.fieldKey + '-' + i"
                    class="field-value-line"
                  >
                    <br v-if="i > 0" />
                    {{ line }}
                  </span>
                </template>
                <template v-else>
                  {{ getFieldValue(field.fieldKey) || '-' }}
                </template>
              </span>
            </div>
          </div>
        </template>

        <!-- 其它项单独一行 -->
        <div
          v-for="field in otherFields"
          :key="field.fieldKey"
          class="field-row"
        >
          <span class="field-label">{{ field.fieldLabel }}</span>
          <span class="field-value">
            <template v-if="field.fieldType === 'image'">
              <template
                v-if="getImageUrls(getFieldValue(field.fieldKey)).length"
              >
                <div class="field-image-list">
                  <img
                    v-for="(url, idx) in getImageUrls(
                      getFieldValue(field.fieldKey)
                    )"
                    :key="field.fieldKey + '-' + idx"
                    class="field-image field-image-clickable"
                    :src="url"
                    alt=""
                    @click="
                      openImagePreview(
                        getImageUrls(getFieldValue(field.fieldKey)),
                        idx
                      )
                    "
                  />
                </div>
              </template>
              <span v-else>-</span>
            </template>
            <template v-else-if="field.fieldType === 'checkbox'">
              {{ formatArrayValue(getFieldValue(field.fieldKey)) }}
            </template>
            <template v-else-if="field.fieldType === 'region'">
              <span
                v-for="(line, i) in getRegionLines(
                  getFieldValue(field.fieldKey)
                )"
                :key="field.fieldKey + '-' + i"
                class="field-value-line"
              >
                <br v-if="i > 0" />
                {{ line }}
              </span>
            </template>
            <template v-else>
              {{ getFieldValue(field.fieldKey) || '-' }}
            </template>
          </span>
        </div>

        <div v-if="$slots.actions" class="collection-detail-actions">
          <slot name="actions" />
        </div>
      </div>
      <div v-else class="empty-state">
        {{ t('user_messages_review.empty_collected') }}
      </div>
    </div>

    <PwcImagePreview
      v-model="imagePreviewVisible"
      :images="imagePreviewImages"
      :initial-index="imagePreviewInitialIndex"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Icon as PlvIcon } from '@polyv/polyv-ui/lib-admin';
import { PwcImagePreview } from '@polyv/vue-components';
import {
  type ViewerInfo,
  type FormTemplate,
  type FormField,
  type FormRecordStatus,
  REVIEW_STATUS_MAP
} from '@/types/column-form-template';
import { defaultAvatar } from '@/utils/const';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

const INLINE_FIELD_TYPES = ['name', 'phone', 'region'] as const;

/** Vue 2 运行时会把 `T | null` 编成 `type: Object` 且不接受 null；用可选 + undefined 避免控制台告警 */
const props = defineProps<{
  loading: boolean;
  viewer?: ViewerInfo | null;
  formTemplate?: Pick<FormTemplate, 'name' | 'fields'> | null;
  formData?: Record<string, unknown> | null;
  status?: FormRecordStatus;
  showGenderIcon?: boolean;
}>();

const showGenderIcon = computed(
  () => props.showGenderIcon === undefined || props.showGenderIcon
);

const imagePreviewVisible = ref(false);
const imagePreviewImages = ref<string[]>([]);
const imagePreviewInitialIndex = ref(0);

function openImagePreview(urls: string[], initialIndex: number) {
  imagePreviewImages.value = urls;
  imagePreviewInitialIndex.value = initialIndex;
  imagePreviewVisible.value = true;
}

function isFormField(f: unknown): f is FormField {
  if (f == null || typeof f !== 'object') return false;
  const o = f as Record<string, unknown>;
  return (
    typeof o.fieldKey === 'string' &&
    typeof o.fieldLabel === 'string' &&
    typeof o.fieldType === 'string'
  );
}

const allFields = computed<FormField[]>(() => {
  const raw = props.formTemplate?.fields;
  if (!Array.isArray(raw)) return [];
  return raw.filter(isFormField);
});

const inlineFields = computed(() =>
  allFields.value.filter((f) =>
    INLINE_FIELD_TYPES.includes(
      f.fieldType as (typeof INLINE_FIELD_TYPES)[number]
    )
  )
);

const otherFields = computed(() =>
  allFields.value.filter(
    (f) =>
      !INLINE_FIELD_TYPES.includes(
        f.fieldType as (typeof INLINE_FIELD_TYPES)[number]
      )
  )
);

function getFieldValue(fieldKey: string): unknown {
  return props.formData?.[fieldKey] ?? '';
}

/** 图片类型：兼容字符串或字符串数组，统一为 string[] */
function getImageUrls(value: unknown): string[] {
  if (value == null || value === '') return [];
  if (Array.isArray(value)) {
    return value
      .filter((v) => v != null && String(v).trim() !== '')
      .map((v) => String(v).trim());
  }
  return [String(value).trim()];
}

function formatArrayValue(value: unknown): string {
  if (Array.isArray(value)) return value.join('、');
  return String(value || '-');
}

/**
 * 地域为 [省, 市, 区, 详细地址?] 数组：
 * 前三位用空格拼接，第四位非空时换行显示并加「详细地址：」前缀
 */
function formatRegionValue(value: unknown): string {
  if (!Array.isArray(value)) return value ? String(value) : '-';
  const raw = value.map((v) => (v != null ? String(v).trim() : ''));
  const regionLevels = raw.slice(0, 3).filter(Boolean);
  const detail = raw[3];
  const regionStr = regionLevels.length ? regionLevels.join(' ') : '';
  const detailStr = detail ? `详细地址：${detail}` : '';
  if (regionStr && detailStr) return `${regionStr}\n${detailStr}`;
  if (regionStr) return regionStr;
  if (detailStr) return detailStr;
  return '-';
}

/** 地域展示用：按 \n 拆成多行，供模板用 <br> 换行，避免 pre-line 影响对齐 */
function getRegionLines(value: unknown): string[] {
  const str = formatRegionValue(value);
  return str === '-' ? ['-'] : str.split('\n');
}

function getStatusLabel(status: FormRecordStatus) {
  if (status === 0) return t('user_messages_review.status_pending');
  if (status === 1) return t('user_messages_review.status_approved');
  if (status === 2) return t('user_messages_review.status_rejected');
  return REVIEW_STATUS_MAP?.[status]?.label || '';
}

function getStatusColor(status: FormRecordStatus) {
  return REVIEW_STATUS_MAP?.[status]?.color || '#94A3B8';
}

function getStatusBg(status: FormRecordStatus) {
  const color = REVIEW_STATUS_MAP?.[status]?.color || '#94A3B8';
  return `${color}15`;
}
</script>

<style scoped lang="scss">
.collection-detail-layout {
  .user-card {
    background: #FFFFFF;
    border-radius: 8px;
    padding: 24px;
    margin-bottom: 16px;

    .user-profile {
      display: flex;
      align-items: center;
      gap: 16px;

      .avatar {
        width: 56px;
        height: 56px;
        border-radius: 50%;
        background: #F8FAFC;
        object-fit: cover;
      }

      .user-meta {
        .name-row {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 4px;

          .nickname {
            font-size: 18px;
            font-weight: 600;
            color: #172554;
          }

          .gender-icon {
            font-size: 16px;
            color: #0F766E;
          }

          .status-tag {
            font-size: 12px;
            padding: 2px 8px;
            border-radius: 2px;
          }
        }

        .form-name {
          font-size: 14px;
          color: #64748B;
        }
      }
    }
  }

  .collection-info-card {
    background: #FFFFFF;
    border-radius: 8px;
    padding: 24px;
  }

  .section-title {
    font-size: 16px;
    font-weight: 600;
    color: #172554;
    margin-bottom: 20px;
    padding-left: 12px;
    border-left: 4px solid #0F766E;
    line-height: 1;
  }

  .fields-list {
    padding-left: 12px;

    .field-row {
      margin-bottom: 20px;

      .field-label {
        font-size: 13px;
        color: #64748B;
        display: block;
        margin-bottom: 6px;
      }

      .field-value {
        font-size: 15px;
        color: #172554;
        word-break: break-all;

        .field-image-list {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .field-image {
          width: 80px;
          height: 80px;
          min-width: 80px;
          min-height: 80px;
          border-radius: 4px;
          object-fit: cover;
          background: #F8FAFC;

          &.field-image-clickable {
            cursor: pointer;
          }
        }
      }

      &.field-row-inline {
        display: flex;
        flex-wrap: wrap;
        gap: 24px 48px;

        .inline-field {
          flex: 1;
          min-width: 140px;
          max-width: 280px;
        }
      }
    }
  }

  .empty-state {
    text-align: center;
    padding: 48px;
    color: #64748B;
  }

  .collection-detail-actions {
    margin-top: 16px;
  }
}
</style>
