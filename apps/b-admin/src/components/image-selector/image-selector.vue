<template>
  <div class="image-selector">
    <!-- 预览区域 -->
    <div v-if="value" class="image-preview" @click="openSelector">
      <img
        :src="value"
        :alt="t('image_selector.preview_alt')"
        class="preview-img"
      />
      <div class="preview-overlay">
        <span class="preview-text">{{ t('image_selector.replace_hint') }}</span>
      </div>
    </div>
    <!-- 上传按钮 -->
    <div v-else class="upload-placeholder" @click="openSelector">
      <slot name="placeholder">
        <div class="upload-icon">
          <pwc-icon-add />
        </div>
      </slot>
    </div>

    <!-- 素材库选择弹窗 -->
    <material-selector-dialog
      :value="selectorVisible"
      default-type="image"
      :allowed-types="['image']"
      @input="selectorVisible = $event"
      @select="handleSelect"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
// import { Icon as PlvIcon } from '@polyv/polyv-ui/lib-admin';
import MaterialSelectorDialog from '@/pages/material/components/material-selector-dialog.vue';
import type { MaterialItem } from '@/types/material';
import { PwcIconAdd } from '@polyv/vue-components';
import { useI18n } from '@/intl/i18n';

const props = defineProps<{
  value?: string;
}>();

const emit = defineEmits<{
  (e: 'input', value: string): void;
  (e: 'change', value: string): void;
}>();

const { t } = useI18n();
const selectorVisible = ref(false);

function openSelector() {
  selectorVisible.value = true;
}

function handleSelect(material: MaterialItem | MaterialItem[]) {
  if (Array.isArray(material)) return;
  if (material.type === 'image' && material.fileUrl) {
    emit('input', material.fileUrl);
    emit('change', material.fileUrl);
    selectorVisible.value = false;
  }
}
</script>

<style lang="scss" scoped>
.image-selector {
  .image-preview {
    position: relative;
    width: 100%;
    height: 100%;
    cursor: pointer;
    border: 1px solid #E2E8F0;
    border-radius: 4px;
    overflow: hidden;

    .preview-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .preview-overlay {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(11, 18, 32, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transition: opacity 0.3s;

      .preview-text {
        color: #FFFFFF;
        font-size: 14px;
      }
    }

    &:hover .preview-overlay {
      opacity: 1;
    }
  }

  .upload-placeholder {
    width: 100%;
    height: 100%;
    border: 1px dashed #E2E8F0;
    border-radius: 4px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: border-color 0.3s;
    background: #F8FAFC;

    &:hover {
      border-color: #0F766E;
    }

    .upload-icon {
      font-size: 28px;
      color: #64748B;
      // margin-bottom: 8px;

      // :deep(.plv-icon) {
      //   font-size: 28px;
      //   color: #64748B;
      // }
    }

    .upload-text {
      color: #475569;
      font-size: 14px;
    }
  }
}
</style>
