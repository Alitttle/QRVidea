<template>
  <main-container class="video-list-page">
    <div class="page-content">
      <!-- 功能设置侧栏 -->
      <div class="category-sidebar">
        <div class="category-header">
          <h3>{{ t('global_video_setting.nav_sidebar_title') }}</h3>
        </div>
        <plv-tree
          class="category-list"
          :current-value="state.selectedCategory"
          :data="routeNavItem"
          :indent="8"
          highlight-current
          accordion
          node-bg-color="#ffffff"
          highlight-bg-color="#F1F5F9"
          hovering-bg-color="#F1F5F9"
          @update:current-value="handleCategoryChange"
          @click-node="handleNodeClick"
        >
          <template #default="{ node }">
            <div class="category-item-data">
              <div class="category-item-name" v-html="node.label"></div>
            </div>
          </template>
        </plv-tree>
      </div>

      <!-- 右侧主内容区 -->
      <div class="main-content">
        <router-view />
      </div>
    </div>
  </main-container>
</template>

<script setup lang="ts">
import { Tree as PlvTree } from '@polyv/polyv-ui/lib-admin';
import MainContainer from '@/layout/components/main-content-index.vue';
import { reactive, watch, getCurrentInstance, computed } from 'vue';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

const { proxy } = getCurrentInstance()!;
const router = proxy.$router;
const currentPath = computed(() => proxy.$route.path);

const state = reactive({
  selectedCategory: ''
});

const routeNavItem = computed(() => [
  {
    id: 'video',
    label: t('global_video_setting.nav_item_video'),
    path: '/secure/global-setting/video'
  },
  {
    id: 'host',
    label: t('global_video_setting.nav_item_host'),
    path: '/secure/global-setting/host'
  },
  {
    id: 'footer',
    label: t('global_video_setting.nav_item_footer'),
    path: '/secure/global-setting/footer'
  }
]);

const handleCategoryChange = (value: string) => {
  state.selectedCategory = value;
};

const handleNodeClick = (node: { path?: string }) => {
  if (node.path) {
    router.push(node.path);
  }
};

// 根据当前路由设置选中状态
const updateSelectedCategory = () => {
  const currentItem = routeNavItem.value.find(
    (item) => item.path === currentPath.value
  );
  if (currentItem) {
    state.selectedCategory = currentItem.id;
  }
};

// 监听路由变化，更新选中状态
watch(
  currentPath,
  () => {
    updateSelectedCategory();
  },
  { immediate: true }
);
</script>

<style lang="scss" scoped>
.video-list-page {
  height: 100%;
  background: #FFFFFF;
  display: flex;
  flex-direction: column;

  .page-content {
    flex: 1;
    display: flex;
    overflow: hidden;
  }

  // 左侧分类栏
  .category-sidebar {
    width: 180px;
    background: #FFFFFF;
    border-right: 1px solid #E2E8F0;
    display: flex;
    flex-direction: column;
    padding-right: 20px;

    .category-header {
      padding: 16px 0;
      border-bottom: 1px solid #E2E8F0;

      h3 {
        margin: 0;
        font-size: 18px;
        font-weight: 600;
        color: #475569;
      }
    }

    .category-list {
      flex: 1;
      overflow-y: auto;
      padding: 12px 0;
    }
  }

  // 右侧主内容区
  .main-content {
    flex: 1;
    padding: 0 9px 4px 22px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
}

.category-item-data {
  display: flex;
  justify-content: space-between;

  .category-item-name {
    width: 120px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

@media (width <= 720px) {
  .video-list-page {
    .page-content {
      flex-direction: column;
      overflow: auto;
    }

    .category-sidebar {
      width: 100%;
      max-height: 170px;
      flex: none;
      padding: 0 0 8px;
      border-right: 0;
      border-bottom: 1px solid #E7F5F3;

      .category-header {
        padding: 11px 14px;

        h3 {
          font-size: 15px;
        }
      }

      .category-list {
        max-height: 112px;
        padding: 4px 8px;
      }
    }

    .main-content {
      width: 100%;
      min-height: 520px;
      padding: 10px;
      overflow: visible;
    }
  }

  .category-item-data .category-item-name {
    width: auto;
    max-width: 240px;
  }
}
</style>
