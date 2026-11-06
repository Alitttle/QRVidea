<template>
  <plv-dialog
    :visible="value"
    :title="t('material_page.move_dialog_title')"
    width="400px"
    @visibleChange="$emit('input', $event)"
    @close="handleClose"
  >
    <div class="move-dialog-content">
      <p class="move-tip">
        {{ t('material_page.move_tip', { count: materialIds.length }) }}
      </p>
      <div class="group-list">
        <div
          v-for="group in displayGroupList"
          :key="group.id"
          class="group-item"
          :class="{ selected: selectedGroupId === group.id }"
          @click="handleSelectGroup(group.id)"
        >
          <span
            v-if="group.childGroupCount && group.childGroupCount > 0"
            class="group-expand-icon"
            @click.stop="handleToggleExpand(group)"
          >
            <pwc-icon-caret-down v-if="group.isExpanded" />
            <pwc-icon-caret-right v-else />
          </span>
          <span v-else class="group-expand-placeholder" />
          <span
            class="group-name"
            :style="{ paddingLeft: `${(group.level || 0) * 16}px` }"
          >
            {{ group.name }}
          </span>
          <span class="group-count">{{ group.materialCount ?? 0 }}</span>
          <plv-icon
            v-if="selectedGroupId === group.id"
            class="plv-admin-icon-check selected-icon"
          />
        </div>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <cuplayer-button type="cancel" @click="handleClose">
          {{ t('material_page.btn_cancel') }}
        </cuplayer-button>
        <cuplayer-button
          type="new"
          :disabled="selectedGroupId === null"
          :loading="loading"
          @click="handleSubmit"
        >
          {{ t('material_page.move_confirm') }}
        </cuplayer-button>
      </div>
    </template>
  </plv-dialog>
</template>

<script lang="ts" setup>
import { ref, watch } from 'vue';
import {
  Dialog as PlvDialog,
  Icon as PlvIcon,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { PwcIconCaretDown, PwcIconCaretRight } from '@polyv/vue-components';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import {
  moveMaterialToGroupApi,
  getMaterialGroupListApi
} from '@/apis/material';
import type { MaterialGroup, MaterialType } from '@/types/material';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

type MaterialGroupWithLevel = MaterialGroup & {
  level?: number;
  isExpanded?: boolean;
};

const props = defineProps<{
  value: boolean;
  materialIds: string[];
  /** 素材类型，用于按需加载子分组 */
  materialType: MaterialType;
  groupList: MaterialGroupWithLevel[];
}>();

const emit = defineEmits<{
  (e: 'input', value: boolean): void;
  (e: 'success'): void;
}>();

const selectedGroupId = ref<number | null>(null);
const loading = ref(false);
/** 弹窗内展示的分组列表（支持展开子分组） */
const displayGroupList = ref<MaterialGroupWithLevel[]>([]);

// 初始化展示列表（弹窗打开时仅展示顶层分组）
function initDisplayList() {
  displayGroupList.value = (props.groupList || [])
    .filter((g) => (g.level ?? 0) === 0)
    .map((g) => ({
      ...g,
      id: Number(g.id),
      level: 0,
      isExpanded: false
    }));
}

// 展开/折叠子分组
async function handleToggleExpand(group: MaterialGroupWithLevel) {
  if (!group.childGroupCount || group.childGroupCount <= 0) return;

  const index = displayGroupList.value.findIndex((g) => g.id === group.id);
  if (index === -1) return;

  const level = group.level ?? 0;

  if (group.isExpanded) {
    // 折叠：移除当前分组下的所有子项（level 大于当前且连续）
    let removeCount = 0;
    for (let i = index + 1; i < displayGroupList.value.length; i++) {
      const item = displayGroupList.value[i];
      if ((item.level ?? 0) <= level) break;
      removeCount++;
    }
    if (removeCount > 0) {
      displayGroupList.value.splice(index + 1, removeCount);
    }
    group.isExpanded = false;
    return;
  }

  // 展开：拉取子分组并插入
  try {
    const res = await getMaterialGroupListApi({
      type: props.materialType,
      parentId: group.id
    });
    const children: MaterialGroupWithLevel[] = (res || []).map((child) => ({
      ...child,
      id: Number(child.id),
      level: level + 1,
      isExpanded: false
    }));
    if (children.length) {
      displayGroupList.value.splice(index + 1, 0, ...children);
    }
    group.isExpanded = true;
  } catch (error) {
    console.error('获取子分组失败:', error);
  }
}

// 选择分组
function handleSelectGroup(groupId: number) {
  selectedGroupId.value = groupId;
}

// 提交
async function handleSubmit() {
  if (selectedGroupId.value === null) return;
  if (props.materialIds.length === 0) return;

  try {
    loading.value = true;
    await moveMaterialToGroupApi({
      materialIds: props.materialIds,
      groupId: selectedGroupId.value
    });
    Toast.success(t('material_page.toast_move_ok'));
    emit('success');
    handleClose();
  } catch (error: unknown) {
    const err = error as {
      response?: { data?: { message?: string } };
      message?: string;
    };
    const msg = err?.response?.data?.message || err?.message;
    if (msg === '目标分组不存在') {
      Toast.error(t('material_page.err_target_group_missing'));
    } else if (msg === '目标分组与素材类型不匹配') {
      Toast.error(t('material_page.err_move_type_mismatch'));
    } else {
      Toast.error(t('material_page.toast_move_fail'));
    }
  } finally {
    loading.value = false;
  }
}

// 关闭
function handleClose() {
  selectedGroupId.value = null;
  emit('input', false);
}

// 监听弹窗打开，重置状态并初始化展示列表
watch(
  () => props.value,
  (newVal) => {
    if (newVal) {
      selectedGroupId.value = null;
      initDisplayList();
    }
  }
);
</script>

<style lang="scss" scoped>
.move-dialog-content {
  padding: 16px 0;

  .move-tip {
    margin: 0 0 16px;
    font-size: 14px;
    color: #475569;
  }

  .group-list {
    max-height: 300px;
    overflow-y: auto;
    border: 1px solid #F1F5F9;
    border-radius: 4px;

    .group-item {
      display: flex;
      align-items: center;
      padding: 12px 16px;
      cursor: pointer;
      transition: background 0.2s;
      border-bottom: 1px solid #F1F5F9;

      &:last-child {
        border-bottom: none;
      }

      &:hover {
        background: #F1F5F9;
      }

      &.selected {
        background: #F1F5F9;
      }

      .group-expand-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        margin-right: 4px;
        cursor: pointer;
        color: #475569;

        &:hover {
          color: #0F766E;
        }
      }

      .group-expand-placeholder {
        display: inline-block;
        width: 24px;
        margin-right: 0;
      }

      .group-name {
        flex: 1;
        font-size: 14px;
        color: #172554;
      }

      .group-count {
        font-size: 12px;
        color: #64748B;
        margin-right: 8px;
      }

      .selected-icon {
        color: #0F766E;
        font-size: 16px;
      }
    }
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
