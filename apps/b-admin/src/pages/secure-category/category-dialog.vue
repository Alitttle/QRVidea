<template>
  <plv-dialog
    :visible="value"
    :title="resolvedTitle"
    width="800px"
    @visibleChange="handleVisibleChange"
  >
    <div class="move-dialog-content">
      <plv-tree
        class="category-list"
        :data="categoryListState.flatCategoryTree"
        highlight-current
        accordion
        node-bg-color="#ffffff"
        highlight-bg-color="#F1F5F9"
        hovering-bg-color="#F1F5F9"
        @click-node="handleNodeClick"
      >
        <template #default="{ node }">
          <div class="category-item">
            <div class="category-item-name">
              {{ localizeVideoCategoryLabel(node.id, node.label) }}
            </div>
            <source-play-button v-if="showSource(node)"></source-play-button>
          </div>
        </template>
      </plv-tree>
    </div>
  </plv-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { categoryListStore } from '@/pages/secure-category/use-category-list';
import { VideoCategoryTree } from '@/types/secure-video';
import {
  Tree as PlvTree,
  Dialog as PlvDialog
} from '@polyv/polyv-ui/lib-admin';
import sourcePlayButton from './source-play-button.vue';
import { useI18n } from '@/intl/i18n';
import { localizeVideoCategoryLabel } from '@/tools/localize-video-category-label';

const props = defineProps({
  title: {
    type: String,
    default: ''
  },
  value: {
    type: Boolean,
    default: false
  }
});

const { t } = useI18n();

const resolvedTitle = computed(() =>
  props.title ? props.title : t('video_category_manage.pick_folder_title')
);

const emit = defineEmits(['input', 'select']);

const { categoryListState } = categoryListStore;

function handleVisibleChange(visible: boolean) {
  emit('input', visible);
}

function handleNodeClick(node: VideoCategoryTree) {
  emit('select', node);
}

function showSource(data: VideoCategoryTree) {
  return data.cataProfile?.status === 'Y' && data.cataProfile?.ext?.keepsource;
}
</script>

<style lang="scss" scoped>
.category-list {
  height: 85%;
  overflow: auto;
  border: 1px solid #F1F5F9;
  border-radius: 8px;
  padding: 12px;
  background: #FFFFFF;
}

:deep(.plv-tree) {
  > .plv-tree__node:first-child {
    > .plv-tree__node__content:first-child {
      padding-left: 0 !important;
    }
  }
}

:deep(.plv-tree__node) {
  border-bottom: 1px solid #E2E8F0;
}

.category-item {
  display: flex;
  align-items: center;

  .category-item-name {
    margin-right: 10px;
  }
}

@media (max-width: 900px) {
  .category-list {
    max-height: 55vh;
  }

  .category-item {
    min-width: 0;
    overflow-wrap: anywhere;
  }
}
</style>
