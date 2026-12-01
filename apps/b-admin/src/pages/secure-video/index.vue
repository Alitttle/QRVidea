<template>
  <div class="video-list-page">
    <secure-page-panel>
      <!-- 标题行 + 距横分割线 22px + 1px 线 + 距下方内容 22px，与列表主区左内边距一致 -->
      <div class="video-index-page-band">
        <div class="video-index-page-band__titles">
          <div
            class="video-index-page-band__cell video-index-page-band__cell--side"
          >
            <h2 class="video-index-page-band__title">
              {{ t('video_page.sidebar_title') }}
            </h2>
          </div>
          <div class="video-index-page-band__titles-rule" aria-hidden="true" />
          <div
            class="video-index-page-band__cell video-index-page-band__cell--main"
          >
            <div class="video-index-page-band__main-titles">
              <h2 class="video-index-page-band__title">
                {{ t('video_list.list_title') }}
              </h2>
              <span class="video-index-page-band__count">{{ listTotal }}</span>
            </div>
            <div class="video-index-page-band__main-actions">
              <cuplayer-button
                class="category-actions-btn"
                width="120px"
                type="new"
                @click="handleUploadVideo"
              >
                {{ t('video_page.upload') }}
              </cuplayer-button>
            </div>
          </div>
        </div>
        <div class="video-index-page-band__divider" />
      </div>

      <div class="page-content">
        <!-- 左侧分类栏 -->
        <div class="category-sidebar">
          <plv-tree
            class="category-list"
            :current-value="state.selectedCategory"
            :data="categoryListState.flatCategoryTree"
            :indent="8"
            highlight-current
            accordion
            node-bg-color="#ffffff"
            highlight-bg-color="#F1F5F9"
            hovering-bg-color="#F1F5F9"
            @click-node="handleNodeClick"
          >
            <template #default="{ node }">
              <div class="category-item-data">
                <div class="category-item-name">
                  {{ localizeVideoCategoryLabel(node.id, node.label) }}
                </div>
                <div class="category-item-count" v-html="node.articles"></div>
              </div>
            </template>
          </plv-tree>
          <div class="category-actions">
            <cuplayer-button
              class="category-actions-btn"
              type="operate"
              @click="addCategoryForm.visible = true"
            >
              {{ t('video_page.new_folder') }}
            </cuplayer-button>
            <cuplayer-button
              class="category-actions-btn"
              type="operate"
              @click="manageCategory"
            >
              {{ t('video_page.manage') }}
            </cuplayer-button>
          </div>
        </div>

        <cuplayer-video-list
          ref="videoListRef"
          hide-page-title-row
          :list-title="t('video_list.list_title')"
          :need-action-column="true"
          :cataid="state.selectedCategory"
          @total-change="listTotal = $event"
        >
          <template #bottomActions>
            <cuplayer-button
              class="action-btn"
              type="delete"
              @click="handleBatchDelete"
            >
              {{ t('video_page.delete_videos') }}
            </cuplayer-button>

            <cuplayer-button
              class="action-btn"
              type="operate"
              @click="switchMoveDialog"
            >
              {{ t('video_page.move_videos') }}
            </cuplayer-button>
          </template>
        </cuplayer-video-list>
      </div>
    </secure-page-panel>

    <!-- 新增分类 -->
    <add-item-dialog
      :value="addCategoryForm.visible"
      :title="t('video_page.add_folder_title')"
      :placeholder="t('video_page.add_folder_placeholder')"
      :confirm-text="t('video_page.add_folder_confirm')"
      @input="addCategoryForm.visible = $event"
      @confirm="handleAddOrModifyCategory"
    />

    <!-- 弹窗选择移动视频的分类 -->
    <category-dialog
      v-model="state.showMoveDialog"
      :title="t('video_page.move_folder_title')"
      @select="moveVideoCategory"
    ></category-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useVideoCategoryList } from './secure-video-hooks';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import { Tree as PlvTree } from '@polyv/polyv-ui/lib-admin';
import { categoryListStore } from '../secure-category/use-category-list';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import CuplayerVideoList from '@/pages/secure-video/components/video-list.vue';
import AddItemDialog from '@/components/AddItemDialog.vue';
import CategoryDialog from '@/pages/secure-category/category-dialog.vue';
import { useI18n } from '@/intl/i18n';
import { localizeVideoCategoryLabel } from '@/tools/localize-video-category-label';

const { t } = useI18n();
const { categoryListState } = categoryListStore;

const listTotal = ref(0);

const {
  state,
  addCategoryForm,
  videoListRef,
  handleNodeClick,
  init,
  manageCategory,
  handleAddOrModifyCategory,
  moveVideoCategory,
  handleUploadVideo,
  handleBatchDelete,
  switchMoveDialog
} = useVideoCategoryList();

// 初始化
onMounted(async () => {
  await init();
});
</script>

<style lang="scss" scoped>
.video-list-page {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.video-list-page :deep(.secure-page-panel) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.video-index-page-band {
  position: relative;
  overflow: visible;
  flex-shrink: 0;
  margin-top: 0;
  margin-bottom: 18px;
  padding: 18px 20px 0;
  border: 1px solid #E7F5F3;
  border-radius: 16px;
  background:
    radial-gradient(circle at 92% 8%, rgb(15 118 110 / 8%), transparent 26%),
    radial-gradient(circle at 12% 12%, rgb(15 118 110 / 10%), transparent 32%),
    linear-gradient(135deg, #E7F5F3, #ffffff);

  &::after {
    content: '';
    position: absolute;
    top: 8px;
    right: 5%;
    width: 130px;
    height: 130px;
    border: 1px solid rgb(15 118 110 / 8%);
    border-radius: 50%;
    pointer-events: none;
  }
}

.video-index-page-band__titles {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 240px 1px minmax(0, 1fr);
  align-items: stretch;
  min-height: 34px;
  column-gap: 0;
}

.video-index-page-band__titles-rule {
  width: 1px;
  background: transparent;
  justify-self: center;
}

.video-index-page-band__cell--side {
  padding-right: 12px;
  box-sizing: border-box;
}

.video-index-page-band__cell--main {
  position: relative;
  min-width: 0;
  padding-left: 12px;
  padding-right: 140px;
  box-sizing: border-box;
}

.video-index-page-band__main-titles {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 20px;
}

.video-index-page-band__title {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  margin: 0;
  color: #172554;
  font-size: 22px;
  font-weight: 680;
  line-height: 32px;
  letter-spacing: -0.025em;

  &::before {
    content: '';
    width: 5px;
    height: 22px;
    border-radius: 99px;
    background: linear-gradient(180deg, #0F766E, #0d9488);
    box-shadow: 0 4px 12px rgb(15 118 110 / 20%);
  }
}

.video-index-page-band__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 21px;
  margin: 0;
  padding: 0 7px;
  border-radius: 999px;
  color: #0F766E;
  background: #F8FAFC;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
}

.video-index-page-band__main-actions {
  position: absolute;
  right: 0;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
}

.video-index-page-band__divider {
  height: 1px;
  margin-top: 16px;
  margin-right: -20px;
  margin-left: -20px;
  background: #F8FAFC;
}

.page-content {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;

  :deep(.video-list-container) {
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
}

.category-sidebar {
  width: 240px;
  flex-shrink: 0;
  background: #FFFFFF;
  border-right: 1px solid #E2E8F0;
  display: flex;
  flex-direction: column;
  padding-right: 20px;
  box-sizing: border-box;

  :deep(.plv-tree) {
    > .plv-tree__node:first-child {
      > .plv-tree__node__content:first-child {
        padding-left: 0 !important;
      }
    }
  }

  .category-list {
    flex: 1;
    overflow-y: auto;
    padding: 12px 0;
  }

  .category-actions {
    display: flex;
    justify-content: stretch;
    align-items: center;
    flex-wrap: wrap;
    min-height: 70px;
    height: auto;
    padding: 8px 0;
    gap: 8px;
    overflow: visible;

    .category-actions-btn {
      min-width: 0 !important;
      flex: 1 1 calc(50% - 4px);
      padding: 8px 6px;
      white-space: nowrap;
    }
  }
}

.category-item-data {
  display: flex;
  justify-content: space-between;

  .category-item-name {
    width: 170px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .category-item-count {
    width: 30px;
  }
}

:deep(.plv-dropdown__popper) {
  background: #FFFFFF;
  border: 1px dashed #E2E8F0;
  box-shadow: 0 4px 10px 0 rgb(23 37 84 / 30%);
  border-radius: 5px;
  padding: 12px 0;

  .plv-dropdown-menu__item {
    padding: 8px 24px;
    font-size: 12px;
    color: #64748B;
    line-height: 30px;

    &:hover {
      background: #F8FAFC;
      color: #475569;
    }
  }
}

:deep(.plv-table-body__tr--hover) {
  button {
    background-color: #F8FAFC;
  }
}

@media (max-width: 900px) {
  .video-list-page,
  .video-list-page :deep(.secure-page-panel) {
    height: auto;
  }

  .page-content {
    flex-direction: column;
    overflow: visible;
    gap: 16px;
  }

  .category-sidebar {
    width: 100%;
    padding: 0 0 8px;
    border-right: 0;
    border-bottom: 1px solid #E2E8F0;

    .category-list {
      max-height: min(30vh, 200px);
      padding: 4px 0;
    }

    .category-actions {
      min-height: 0;

      .category-actions-btn {
        min-height: 40px;
        white-space: normal;
      }
    }
  }

  .category-item-data {
    flex: 1;
    min-width: 0;
    gap: 8px;

    .category-item-name {
      width: auto;
      min-width: 0;
    }

    .category-item-count {
      width: auto;
      flex-shrink: 0;
    }
  }

  .video-index-page-band__cell--side,
  .video-index-page-band__titles-rule {
    display: none;
  }

  .video-index-page-band__titles {
    grid-template-columns: minmax(0, 1fr);
  }

  .video-index-page-band__cell--main {
    padding-left: 0;
  }
}

@media (max-width: 720px) {
  .video-index-page-band {
    padding: 15px 15px 0;
    border-radius: 14px;
  }

  .video-index-page-band::after {
    display: none;
  }

  .video-index-page-band__cell--main {
    padding-right: 0;
  }

  .video-index-page-band__main-actions {
    position: static;
    margin-top: 10px;
  }

  .video-index-page-band__main-actions :deep(button) {
    width: 100% !important;
    min-height: 40px;
  }

  .video-index-page-band__divider {
    margin-right: -15px;
    margin-left: -15px;
  }
}
</style>
