<template>
  <div class="form-field-item">
    <div class="drag-handle">
      <span class="drag-dots">⠿</span>
    </div>
    <div class="field-wrapper">
      <div class="field-header">
        <div class="field-title-section">
          <pwc-input
            v-model="localField.fieldLabel"
            class="field-title-input"
            :placeholder="titlePlaceholder"
            :maxlength="15"
            show-word-limit
            @input="emitUpdate"
          />
          <template v-if="hasPlaceholder">
            <span class="field-type-dash">-</span>
            <pwc-input
              v-model="localField.placeholder"
              class="field-placeholder-input"
              :placeholder="defaultPlaceholder"
              :maxlength="15"
              show-word-limit
              @input="emitUpdate"
            />
          </template>
        </div>
      </div>

      <div
        v-if="
          localField.fieldType === 'radio' ||
          localField.fieldType === 'checkbox'
        "
        class="field-options"
      >
        <div
          v-for="(option, index) in localField.options"
          :key="index"
          class="option-item"
        >
          <pwc-input
            :value="option"
            class="option-input"
            :placeholder="
              t('user_messages_create.default_option', { index: index + 1 })
            "
            :maxlength="15"
            show-word-limit
            @input="handleOptionChange(index, $event)"
          />
          <span
            v-if="localField.options && localField.options.length > 1"
            class="option-delete"
            :title="t('user_messages_create.tooltip_delete_option')"
            @click="handleRemoveOption(index)"
          >
            <pwc-icon-close class="option-delete-icon" />
          </span>
        </div>
        <div class="add-option" @click="handleAddOption">
          <pwc-icon-add-circle-outline class="add-option-icon" />
          <span class="add-option-text">
            {{ t('user_messages_create.btn_add_option') }}
          </span>
        </div>
      </div>

      <div class="field-footer">
        <plv-checkbox
          :checked="localField.required"
          @change="handleRequiredChange"
        >
          {{ t('user_messages_create.checkbox_required') }}
        </plv-checkbox>
        <div class="field-actions">
          <span
            class="action-icon"
            :title="t('user_messages_create.tooltip_copy')"
            @click="$emit('copy')"
          >
            <pwc-icon-copy class="action-icon-icon" />
          </span>
          <span
            class="action-icon"
            :title="t('user_messages_create.tooltip_delete')"
            @click="$emit('delete')"
          >
            <pwc-icon-delete class="action-icon-icon" />
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, computed, watch } from 'vue';
import { Checkbox as PlvCheckbox } from '@polyv/polyv-ui/lib-admin';
import {
  PwcInput,
  PwcIconDelete,
  PwcIconCopy,
  PwcIconClose,
  PwcIconAddCircleOutline
} from '@polyv/vue-components';
import { type FormField } from '@/types/column-form-template';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

const props = defineProps<{
  field: FormField;
}>();

const emit = defineEmits<{
  (e: 'update', field: FormField): void;
  (e: 'copy'): void;
  (e: 'delete'): void;
}>();

const PLACEHOLDER_SUPPORTED_TYPES = [
  'name',
  'text',
  'textarea',
  'phone',
  'email',
  'region'
] as const;

const localField = reactive<FormField>({ ...props.field });

watch(
  () => props.field,
  (val) => {
    Object.assign(localField, val);
  },
  { deep: true }
);

const hasPlaceholder = computed(() =>
  (PLACEHOLDER_SUPPORTED_TYPES as readonly string[]).includes(
    localField.fieldType
  )
);

const defaultPlaceholder = computed(() => {
  const label = t(`user_messages_create.field_type_${localField.fieldType}`);
  if (localField.fieldType === 'region') {
    return t('user_messages_create.preview_placeholder_region');
  }
  if (
    localField.fieldType === 'name' ||
    localField.fieldType === 'text' ||
    localField.fieldType === 'textarea' ||
    localField.fieldType === 'phone' ||
    localField.fieldType === 'email'
  ) {
    return t('user_messages_create.preview_placeholder_input', { label });
  }
  return '';
});

const titlePlaceholder = computed(() => {
  const label = t(`user_messages_create.field_type_${localField.fieldType}`);
  return t('user_messages_create.placeholder_field_title', { label });
});

function emitUpdate() {
  emit('update', { ...localField });
}

function handleRequiredChange(val: boolean) {
  localField.required = val;
  emitUpdate();
}

function handleOptionChange(index: number, value: string) {
  if (!localField.options) return;
  localField.options[index] = value;
  emitUpdate();
}

function handleAddOption() {
  if (!localField.options) {
    localField.options = [];
  }
  localField.options.push(
    t('user_messages_create.default_option', {
      index: localField.options.length + 1
    })
  );
  emitUpdate();
}

function handleRemoveOption(index: number) {
  if (!localField.options || localField.options.length <= 1) return;
  localField.options.splice(index, 1);
  emitUpdate();
}
</script>

<style lang="scss" scoped>
.form-field-item {
  display: flex;
  gap: 8px;
  border: 1px solid #F1F5F9;
  border-radius: 8px;
  padding: 16px;
  background: #FFFFFF;
  margin-bottom: 12px;

  &:hover {
    border-color: #E2E8F0;
  }
}

.drag-handle {
  align-self: center;
  cursor: grab;
  color: #64748B;
  font-size: 18px;
  line-height: 1;
  user-select: none;

  .drag-dots {
    display: block;
  }
}

.field-wrapper {
  flex: 1;
  min-width: 0;
}

.field-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.field-title-section {
  display: flex;
  align-items: center;
  flex: 1;
  gap: 8px;

  .field-title-input {
    flex: 1;
  }

  .field-type-dash {
    color: #64748B;
    flex-shrink: 0;
  }

  .field-placeholder-input {
    flex: 1;
    max-width: 260px;
  }
}

.field-options {
  margin-top: 12px;

  .option-item {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;

    .option-indicator {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 16px;
      height: 16px;
    }

    .option-input {
      flex: 1;
      min-width: 0;
    }

    .option-delete {
      flex-shrink: 0;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 4px;
      color: #64748B;

      &:hover {
        color: #172554;
      }

      .option-delete-icon {
        font-size: 16px;
      }
    }
  }

  .add-option {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    color: rgba(11, 18, 32, 0.4);

    .add-option-icon {
      display: inline-flex;
      align-items: center;
      line-height: 0;
      font-size: 16px;
    }

    .add-option-text {
      font-size: 14px;
      line-height: 1;

      &:hover {
        text-decoration: underline;
      }
    }
  }
}

.field-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  padding-top: 8px;
}

.field-actions {
  display: flex;
  gap: 12px;

  .action-icon {
    cursor: pointer;
    color: #64748B;
    display: flex;
    align-items: center;
    padding: 4px;

    &:hover {
      color: #172554;
    }
  }
}
</style>
