<template>
  <div class="field-type-selector">
    <div class="field-type-grid">
      <div
        v-for="item in fieldTypes"
        :key="item.type"
        class="field-type-item"
        :class="{
          disabled: isDisabled(item.type),
          active: hoveredType === item.type && !isDisabled(item.type)
        }"
        @mouseenter="hoveredType = item.type"
        @mouseleave="hoveredType = ''"
        @click="handleSelect(item.type)"
      >
        <img
          :src="getIconUrl(item.icon)"
          :alt="item.label"
          class="field-type-icon"
        />
        <span class="field-type-label">{{ item.label }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import {
  FIELD_TYPE_CONFIG,
  UNIQUE_FIELD_TYPES,
  type FormFieldType
} from '@/types/column-form-template';
import { useI18n } from '@/intl/i18n';
import userIcon from '@/assets/images/user-messages/user.svg';
import emailIcon from '@/assets/images/user-messages/email.svg';
import phoneIcon from '@/assets/images/user-messages/phone-number.svg';
import singleSelectIcon from '@/assets/images/user-messages/single-select.svg';
import multiSelectIcon from '@/assets/images/user-messages/multi-select.svg';
import addressIcon from '@/assets/images/user-messages/adress.svg';
import textIcon from '@/assets/images/user-messages/text.svg';
import longTextIcon from '@/assets/images/user-messages/long-text.svg';
import imageIcon from '@/assets/images/user-messages/image.svg';

const ICON_MAP: Record<string, string> = {
  'user.svg': userIcon,
  'email.svg': emailIcon,
  'phone-number.svg': phoneIcon,
  'single-select.svg': singleSelectIcon,
  'multi-select.svg': multiSelectIcon,
  'adress.svg': addressIcon,
  'text.svg': textIcon,
  'long-text.svg': longTextIcon,
  'image.svg': imageIcon
};

const props = defineProps<{
  existingTypes: FormFieldType[];
}>();

const emit = defineEmits<{
  (e: 'select', type: FormFieldType): void;
}>();
const { t } = useI18n();

const hoveredType = ref('');

const fieldTypes = computed(() =>
  (Object.keys(FIELD_TYPE_CONFIG) as FormFieldType[]).map((type) => ({
    type,
    ...FIELD_TYPE_CONFIG[type],
    label: t(`user_messages_create.field_type_${type}`)
  }))
);

function getIconUrl(icon: string): string {
  return ICON_MAP[icon] || '';
}

function isDisabled(type: FormFieldType): boolean {
  return (
    UNIQUE_FIELD_TYPES.includes(type) && props.existingTypes.includes(type)
  );
}

function handleSelect(type: FormFieldType) {
  if (isDisabled(type)) return;
  emit('select', type);
}
</script>

<style lang="scss" scoped>
.field-type-selector {
  padding: 16px;
}

.field-type-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.field-type-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
  min-width: 110px;

  &:hover:not(.disabled) {
    background: #F1F5F9;
    border-color: #0F766E;
    color: #0F766E;

    .field-type-label {
      color: #0F766E;
      font-weight: 500;
    }
  }

  &.disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
}

.field-type-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.field-type-label {
  font-size: 14px;
  color: #172554;
  white-space: nowrap;
}
</style>
