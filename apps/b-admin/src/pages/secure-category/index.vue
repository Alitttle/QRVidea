<template>
  <main-container>
    <div class="secure-category-page">
      <div class="category-header">
        <h3>{{ t('video_category_manage.page_title') }}</h3>
      </div>
      <div class="category-operate">
        <cuplayer-button
          type="operate"
          @click="handleAddOrModifyCategory(state.selectedCategory || '1')"
        >
          {{ t('video_category_manage.btn_create') }}
        </cuplayer-button>
        <cuplayer-button
          type="operate"
          @click="
            handleAddOrModifyCategory(state.selectedCategory, {
              type: 'modify',
              categoryName: state.selectedCategoryName
            })
          "
        >
          {{ t('video_category_manage.btn_modify') }}
        </cuplayer-button>
        <cuplayer-button
          type="delete"
          @click="handleDeleteCategory(state.selectedCategory)"
        >
          {{ t('video_category_manage.btn_delete') }}
        </cuplayer-button>
        <cuplayer-button
          type="operate"
          @click="handleMoveCategory(state.selectedCategory)"
        >
          {{ t('video_category_manage.btn_move') }}
        </cuplayer-button>
        <cuplayer-button
          v-if="state.selectedNode.parentid === '1'"
          type="operate"
          @click="handleCategoryProps(state.selectedCategory)"
        >
          {{ t('video_category_manage.btn_props_full') }}
        </cuplayer-button>
      </div>
      <div class="category-list">
        <plv-tree
          ref="treeRef"
          :current-value="state.selectedCategory"
          :data="categoryListState.flatCategoryTree"
          :indent="8"
          highlight-current
          accordion
          node-bg-color="#ffffff"
          highlight-bg-color="#E2E8F0"
          hovering-bg-color="#E2E8F0"
          @click-node="handleNodeClick"
        >
          <template #default="{ node }">
            <div class="category-item">
              <div class="category-item-data">
                <div class="category-item-info">
                  <div
                    class="category-item-name"
                    v-html="getNodeLabel(node)"
                  ></div>
                  <source-play-button
                    v-if="showSource(node)"
                  ></source-play-button>
                </div>

                <div class="category-item-count" v-html="node.articles"></div>
              </div>
              <cuplayer-button
                class="category-item-btn"
                size="small"
                background="#F1F5F9"
                text-color="#172554"
                @click="handleAddOrModifyCategory(node.id, {})"
              >
                {{ t('video_category_manage.tree_add') }}
              </cuplayer-button>
              <cuplayer-button
                class="category-item-btn"
                size="small"
                background="#F1F5F9"
                text-color="#172554"
                @click="handleDeleteCategory(node.id)"
              >
                {{ t('video_category_manage.tree_delete') }}
              </cuplayer-button>
              <cuplayer-button
                v-if="Number(node.parentid) === 1"
                class="category-item-btn"
                size="small"
                background="#F1F5F9"
                text-color="#172554"
                @click="handleCategoryProps(node.id)"
              >
                {{ t('video_category_manage.tree_props') }}
              </cuplayer-button>
            </div>
          </template>
        </plv-tree>
      </div>
    </div>
    <!-- 新增分类 -->
    <plv-dialog
      v-model="addOrModifyCategoryState.dialogVisible"
      :title="addOrModifyCategoryState.dialogTitle"
      width="600px"
    >
      <div class="add-category-form">
        <plv-input
          v-model="addOrModifyCategoryState.categoryName"
          :placeholder="t('video_category_manage.placeholder_folder_name')"
        />
      </div>
      <div class="category-dialog-footer">
        <cuplayer-button type="operate" @click="ensureAddOrModifyCategory()">
          {{ t('video_category_manage.confirm') }}
        </cuplayer-button>
      </div>
    </plv-dialog>
    <!-- 删除分类 -->
    <plv-dialog
      v-model="deleteCategoryState.deleteCategoryDialog"
      :title="t('video_category_manage.delete_dialog_title')"
      width="600px"
    >
      <div class="delete-category-tip">
        {{ t('video_category_manage.delete_tip_main') }}
        <br />
        {{ t('video_category_manage.delete_tip_note_title') }}
        <br />
        {{ t('video_category_manage.delete_tip_note_1') }}
        <br />
        {{ t('video_category_manage.delete_tip_note_2') }}
      </div>
      <div class="category-dialog-footer">
        <cuplayer-button type="operate" @click="ensureDeleteCategory()">
          {{ t('video_category_manage.confirm') }}
        </cuplayer-button>
      </div>
    </plv-dialog>
    <!-- 移动分类 -->
    <category-dialog
      v-model="moveCategoryState.dialogVisible"
      :title="t('video_category_manage.move_dialog_title')"
      @select="ensureMoveCategory"
    ></category-dialog>
    <!-- 分类属性设置 -->
    <plv-dialog
      v-model="categoryPropState.dialogVisible"
      :title="t('video_category_manage.props_dialog_title')"
      width="600px"
    >
      <div class="category-props">
        <div class="category-props-header">
          <div class="category-props-title">
            {{ t('video_category_manage.props_enable_title') }}
          </div>
          <plv-switch v-model="categoryPropState.isSettings" />
        </div>
        <div class="text-muted">
          {{ t('video_category_manage.props_enable_hint') }}
        </div>
      </div>
      <div class="category-props">
        <div class="category-props-header">
          <div class="category-props-title">
            {{ t('video_category_manage.props_keepsource_title') }}
          </div>
          <plv-switch v-model="categoryPropState.keepSource" />
        </div>
        <div class="text-muted">
          {{ t('video_category_manage.props_keepsource_hint') }}
        </div>
      </div>
      <div class="category-props-btn">
        <cuplayer-button @click="ensureSaveChangeCategoryProps">
          {{ t('video_category_manage.save') }}
        </cuplayer-button>
      </div>
    </plv-dialog>
  </main-container>
</template>

<script lang="ts" setup>
import { categoryListStore } from '@/pages/secure-category/use-category-list';
import { onMounted, ref } from 'vue';
import {
  Tree as PlvTree,
  Dialog as PlvDialog,
  Input as PlvInput,
  Switch as PlvSwitch
} from '@polyv/polyv-ui/lib-admin';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import MainContainer from '@/layout/components/main-content-index.vue';
import { useCategoryManageHook } from './use-category-manage';
import categoryDialog from './category-dialog.vue';
import sourcePlayButton from './source-play-button.vue';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

const treeRef = ref();
const { categoryListState, initList } = categoryListStore;
const {
  state,
  addOrModifyCategoryState,
  categoryPropState,
  handleAddOrModifyCategory,
  ensureAddOrModifyCategory,
  handleNodeClick,
  getNodeLabel,
  deleteCategoryState,
  handleDeleteCategory,
  ensureDeleteCategory,
  handleCategoryProps,
  ensureSaveChangeCategoryProps,
  moveCategoryState,
  handleMoveCategory,
  ensureMoveCategory,
  showSource
} = useCategoryManageHook();

onMounted(async () => {
  await initList();
  state.selectedCategory = categoryListState.flatCategoryTree[0].id;
});
</script>

<style lang="scss" scoped>
.secure-category-page {
  width: 100%;
  height: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background-color: #FFFFFF;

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

  .category-header {
    color: #475569;
    padding: 16px 0;
    border-bottom: 1px solid #E2E8F0;

    h3 {
      font-size: 18px;
      font-weight: 600;
      margin: 0;
    }
  }

  .category-operate {
    margin: 15px 0;
  }

  .category-list {
    height: 85%;
    overflow: auto;
    border: 1px solid #F1F5F9;
    border-radius: 8px;
    padding: 12px;
    box-shadow: 0 1px 2px rgb(23 37 84 / 3%);
    background: #FFFFFF;
  }

  .category-item {
    display: flex;
    align-items: center;

    .category-item-data {
      width: 280px;
      display: flex;
      justify-content: space-between;
      margin-right: 10px;

      .category-item-info {
        display: flex;

        .category-item-name {
          width: 160px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .category-item-source {
          color: #0F766E;
        }
      }
    }

    .category-item-btn {
      margin-left: 10px;
    }
  }
}

.add-category-form {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 32px;

  span {
    width: 80px;
  }

  :deep(.plv-input) {
    width: 100%;
    height: 100%;

    .plv-input__main {
      height: 100%;
    }
  }
}

.category-dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}

.delete-category-tip {
  font-size: 15px;
  font-weight: 400;
  color: #64748B;
}

.category-props {
  .category-props-header {
    display: flex;
    justify-content: space-between;
    align-items: center;

    .category-props-title {
      font-size: 18px;
      font-weight: bold;
      margin-bottom: 5px;
      color: #172554;
    }
  }

  .text-muted {
    margin-bottom: 10px;
    color: #64748B;
    font-size: 14px;
  }
}

.category-props-btn {
  display: flex;
  justify-content: end;
}

@media (max-width: 900px) {
  .secure-category-page {
    height: auto;

    .category-operate {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .category-list {
      height: auto;
      padding: 8px;
    }

    :deep(.plv-tree__node__content) {
      height: auto;
      min-height: 40px;
      padding-block: 6px;
    }

    .category-item {
      flex: 1;
      min-width: 0;
      flex-wrap: wrap;
      gap: 6px;

      .category-item-data {
        width: 100%;
        min-width: 0;
        margin: 0;
        gap: 6px;
      }

      .category-item-info {
        min-width: 0;

        .category-item-name {
          width: auto;
          min-width: 0;
        }
      }

      .category-item-btn {
        margin: 0;
      }
    }
  }

  .category-props .category-props-header,
  .category-dialog-footer {
    flex-wrap: wrap;
  }
}
</style>
