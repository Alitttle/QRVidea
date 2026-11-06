<template>
  <plv-dialog
    :visible="visible"
    :title="title"
    width="560px"
    :close-on-click-modal="false"
    @visibleChange="onVisibleChange"
  >
    <div v-if="loading" class="cata-pick-loading">{{ loadingText }}</div>
    <div v-else-if="flatNodes.length === 0" class="cata-pick-empty">
      {{ emptyText }}
    </div>
    <div v-else class="cata-pick-list">
      <label
        v-for="node in flatNodes"
        :key="node.id"
        class="cata-pick-row"
        :class="{ 'is-selected': isSelected(node.id) }"
        :style="{ paddingLeft: 12 + node.level * 16 + 'px' }"
      >
        <input
          v-if="multiple"
          type="checkbox"
          :checked="isSelected(node.id)"
          @change="toggle(node.id, node.name)"
        />
        <input
          v-else
          type="radio"
          name="cata-pick-single"
          :checked="isSelected(node.id)"
          @change="selectOne(node.id, node.name)"
        />
        <span>{{ node.name }}</span>
      </label>
    </div>
    <template #footer>
      <div class="cata-pick-footer">
        <cuplayer-button type="cancel" @click="close">
          {{ cancelText }}
        </cuplayer-button>
        <cuplayer-button type="normal" @click="confirm">
          {{ confirmText }}
        </cuplayer-button>
      </div>
    </template>
  </plv-dialog>
</template>

<script lang="ts" setup>
import { ref, watch } from 'vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { Dialog as PlvDialog } from '@polyv/polyv-ui/lib-admin';
import { mergeUnresolvedCatalogNodes } from '@/utils/catalog-tree';
import { loadSubAccountCatalogLookup } from '@/utils/catalog-tree-load';

interface FlatNode {
  id: number;
  name: string;
  level: number;
}

const props = withDefaults(
  defineProps<{
    visible: boolean;
    multiple?: boolean;
    selectedIds?: number[];
    title?: string;
    loadingText?: string;
    emptyText?: string;
    cancelText?: string;
    confirmText?: string;
  }>(),
  {
    multiple: false,
    selectedIds: () => [],
    title: '',
    loadingText: '',
    emptyText: '',
    cancelText: '',
    confirmText: ''
  }
);

const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void;
  (
    e: 'confirm',
    payload: { ids: number[]; names: Record<number, string> }
  ): void;
}>();

const loading = ref(false);
const flatNodes = ref<FlatNode[]>([]);
const picked = ref<Set<number>>(new Set());
const nameMap = ref<Record<number, string>>({});

function isSelected(id: number) {
  return picked.value.has(id);
}

function close() {
  emit('update:visible', false);
}

function onVisibleChange(v: boolean) {
  emit('update:visible', v);
}

function selectOne(id: number, name: string) {
  picked.value = new Set([id]);
  nameMap.value = { ...nameMap.value, [id]: name };
}

function toggle(id: number, name: string) {
  const next = new Set(picked.value);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  picked.value = next;
  nameMap.value = { ...nameMap.value, [id]: name };
}

function confirm() {
  const ids = [...picked.value];
  const names: Record<number, string> = {};
  for (const id of ids) {
    names[id] = nameMap.value[id] || String(id);
  }
  emit('confirm', { ids, names });
  close();
}

watch(
  () => props.visible,
  async (visible) => {
    if (!visible) return;
    picked.value = new Set(props.selectedIds || []);
    loading.value = true;
    try {
      const { nodes, names } = await loadSubAccountCatalogLookup();
      nameMap.value = names;
      flatNodes.value = mergeUnresolvedCatalogNodes(
        nodes,
        props.selectedIds || [],
        names
      );
    } catch {
      nameMap.value = {};
      flatNodes.value = [];
    } finally {
      loading.value = false;
    }
  }
);
</script>

<style scoped lang="scss">
.cata-pick-loading,
.cata-pick-empty {
  padding: 24px;
  text-align: center;
  color: #64748B;
}
.cata-pick-list {
  max-height: 360px;
  overflow: auto;
  border: 1px solid #F1F5F9;
  border-radius: 8px;
}
.cata-pick-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  cursor: pointer;
  &.is-selected {
    background: #F1F5F9;
  }
}
.cata-pick-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  width: 100%;
}
</style>
