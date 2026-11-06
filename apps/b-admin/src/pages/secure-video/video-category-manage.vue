<template>
  <main-container class="video-category-manage">
    <div class="page-content">
      <!-- 右侧主内容区（去除左侧导航栏） -->
      <div class="main-content">
        <!-- 顶部操作栏 -->
        <div class="action-bar">
          <h2 class="section-title">视频目录管理</h2>
          <div class="action-buttons">
            <cuplayer-button type="operate" @click="handleCreateCategory">
              创建目录
            </cuplayer-button>
            <cuplayer-button type="operate" @click="handleModifyCategory">
              修改目录
            </cuplayer-button>
            <cuplayer-button type="operate" @click="handleMoveCategory">
              移动目录
            </cuplayer-button>
            <cuplayer-button type="delete" @click="handleDeleteCategory">
              删除目录
            </cuplayer-button>
            <cuplayer-button type="operate" @click="handleCategorySettings">
              目录属性设置
            </cuplayer-button>
          </div>
        </div>

        <!-- 分类列表 -->
        <div class="category-list-container">
          <div class="category-default">
            <span>默认分类(128)</span>
          </div>

          <div
            v-for="category in categories"
            :key="category.id"
            class="category-item"
          >
            <div class="category-info">
              <span v-if="category.level > 0" class="indent">└</span>
              <span class="category-name">{{ category.name }}</span>
              <span class="category-count">({{ category.count }})</span>
            </div>
            <div class="category-actions">
              <cuplayer-button
                type="operate"
                size="small"
                @click="handleAddSubCategory(category)"
              >
                添加目录
              </cuplayer-button>
              <cuplayer-button
                type="delete"
                size="small"
                @click="handleDeleteSingleCategory(category)"
              >
                删除目录
              </cuplayer-button>
              <cuplayer-button
                type="operate"
                size="small"
                @click="handleCategoryProperty(category)"
              >
                目录属性
              </cuplayer-button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 创建/编辑分类弹窗 -->
    <plv-dialog
      v-model="categoryDialog.visible"
      :title="categoryDialog.title"
      width="500px"
    >
      <plv-form :model="categoryForm" label-width="100px">
        <plv-form-item label="分类名称">
          <plv-input v-model="categoryForm.name" placeholder="请输入分类名称" />
        </plv-form-item>
        <plv-form-item v-if="categoryDialog.type !== 'edit'" label="上级分类">
          <plv-select
            v-model="categoryForm.parentId"
            placeholder="请选择上级分类"
          >
            <plv-select-option :value="0" label="无（作为一级分类）" />
            <plv-select-option
              v-for="cat in parentCategories"
              :key="cat.id"
              :value="cat.id"
              :label="cat.name"
            />
          </plv-select>
        </plv-form-item>
        <plv-form-item label="排序">
          <plv-input-number v-model="categoryForm.sort" :min="0" :max="999" />
        </plv-form-item>
      </plv-form>
      <template #footer>
        <cuplayer-button type="cancel" @click="categoryDialog.visible = false">
          取消
        </cuplayer-button>
        <cuplayer-button type="operate" @click="handleSaveCategory">
          确定
        </cuplayer-button>
      </template>
    </plv-dialog>

    <!-- 分类属性设置弹窗 -->
    <plv-dialog
      v-model="propertyDialog.visible"
      :title="propertyDialog.title"
      width="500px"
    >
      <plv-form :model="propertyForm" label-width="100px">
        <plv-form-item label="观看权限">
          <plv-radio-group v-model="propertyForm.permission">
            <plv-radio value="public">公开</plv-radio>
            <plv-radio value="password">密码访问</plv-radio>
            <plv-radio value="private">私有</plv-radio>
          </plv-radio-group>
        </plv-form-item>
        <plv-form-item
          v-if="propertyForm.permission === 'password'"
          label="访问密码"
        >
          <plv-input
            v-model="propertyForm.password"
            type="password"
            placeholder="请输入访问密码"
          />
        </plv-form-item>
        <plv-form-item label="启用状态">
          <plv-switch v-model="propertyForm.enabled" />
        </plv-form-item>
      </plv-form>
      <template #footer>
        <cuplayer-button type="cancel" @click="propertyDialog.visible = false">
          取消
        </cuplayer-button>
        <cuplayer-button type="operate" @click="handleSaveProperty">
          确定
        </cuplayer-button>
      </template>
    </plv-dialog>
  </main-container>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue';
import MainContainer from '@/layout/components/main-content-index.vue';
import {
  Input as PlvInput,
  Select as PlvSelect,
  SelectOption as PlvSelectOption,
  Dialog as PlvDialog,
  Form as PlvForm,
  FormItem as PlvFormItem,
  InputNumber as PlvInputNumber,
  RadioGroup as PlvRadioGroup,
  Radio as PlvRadio,
  Switch as PlvSwitch,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';

interface Category {
  id: number;
  name: string;
  count: number;
  level: number;
  parentId: number;
}

// 分类数据
const categories = ref<Category[]>([
  {
    id: 1,
    name: '企业宣传片',
    count: 12,
    level: 0,
    parentId: 0
  },
  {
    id: 2,
    name: '产品视频',
    count: 46,
    level: 0,
    parentId: 0
  },
  {
    id: 3,
    name: '产品说明书',
    count: 32,
    level: 1,
    parentId: 2
  },
  {
    id: 4,
    name: '产品使用教程',
    count: 14,
    level: 1,
    parentId: 2
  },
  {
    id: 5,
    name: '企业宣传',
    count: 42,
    level: 0,
    parentId: 0
  },
  {
    id: 6,
    name: '招聘宣传',
    count: 32,
    level: 1,
    parentId: 5
  },
  {
    id: 7,
    name: '宣传册二维码',
    count: 10,
    level: 1,
    parentId: 5
  },
  {
    id: 8,
    name: '产品视频',
    count: 46,
    level: 0,
    parentId: 0
  }
]);

// 可作为父级的分类列表
const parentCategories = ref<Category[]>([
  { id: 1, name: '企业宣传片', count: 12, level: 0, parentId: 0 },
  { id: 2, name: '产品视频', count: 46, level: 0, parentId: 0 },
  { id: 5, name: '企业宣传', count: 42, level: 0, parentId: 0 }
]);

// 分类表单弹窗
const categoryDialog = reactive({
  visible: false,
  title: '创建分类',
  type: 'create' // create | edit | addSub
});

const categoryForm = reactive({
  name: '',
  parentId: 0,
  sort: 0
});

// 属性设置弹窗
const propertyDialog = reactive({
  visible: false,
  title: '目录属性设置'
});

const propertyForm = reactive({
  permission: 'public',
  password: '',
  enabled: true
});

// 重置表单
const resetCategoryForm = () => {
  categoryForm.name = '';
  categoryForm.parentId = 0;
  categoryForm.sort = 0;
};

// 创建分类
const handleCreateCategory = () => {
  categoryDialog.visible = true;
  categoryDialog.title = '创建分类';
  categoryDialog.type = 'create';
  resetCategoryForm();
};

// 修改分类
const handleModifyCategory = () => {
  Toast.info('请选择要修改的分类');
};

// 移动分类
const handleMoveCategory = () => {
  Toast.info('移动分类功能开发中...');
};

// 删除分类
const handleDeleteCategory = () => {
  Toast.info('请选择要删除的分类');
};

// 分类属性设置
const handleCategorySettings = () => {
  propertyDialog.visible = true;
  propertyDialog.title = '目录属性设置';
};

// 添加子分类
const handleAddSubCategory = (parent: Category) => {
  categoryDialog.visible = true;
  categoryDialog.title = `在"${parent.name}"下添加子分类`;
  categoryDialog.type = 'addSub';
  categoryForm.parentId = parent.id;
};

// 删除单个分类
const handleDeleteSingleCategory = (category: Category) => {
  if (confirm(`确定要删除分类"${category.name}"吗？`)) {
    Toast.success('删除成功');
    // TODO: 调用删除接口
  }
};

// 分类属性
const handleCategoryProperty = (category: Category) => {
  propertyDialog.visible = true;
  propertyDialog.title = `"${category.name}"分类属性`;
};

// 保存分类
const handleSaveCategory = () => {
  if (!categoryForm.name) {
    Toast.warning('请输入分类名称');
    return;
  }
  Toast.success(categoryDialog.type === 'edit' ? '修改成功' : '创建成功');
  categoryDialog.visible = false;
  resetCategoryForm();
};

// 保存属性
const handleSaveProperty = () => {
  Toast.success('属性设置成功');
  propertyDialog.visible = false;
};
</script>

<style lang="scss" scoped>
.video-category-manage {
  height: 100%;
  background: #F8FAFC; /* paint_6:816 */
  display: flex;
  flex-direction: column;

  .page-content {
    flex: 1;
    display: flex;
    overflow: hidden;
  }

  // 右侧主内容区
  .main-content {
    flex: 1;
    padding: 16px;
    overflow: hidden;
    display: flex;
    flex-direction: column;

    .action-bar {
      margin-bottom: 16px;

      .section-title {
        margin: 0 0 16px;
        font-size: 18px;
        font-weight: 600;
        color: #475569; /* paint_11:1842 */
      }

      .action-buttons {
        display: flex;
        gap: 12px;

        :deep(.cuplayer-button) {
          height: 28px;
          padding: 0 16px;
          background: #F8FAFC; /* paint_11:6697 */
          border: 1px dashed #E2E8F0; /* paint_11:2594 */
          color: #475569;
          font-size: 12px;
          font-weight: 600;
          border-radius: 2px;

          &:hover {
            background: #F1F5F9;
          }
        }
      }
    }

    .category-list-container {
      flex: 1;
      background: #FFFFFF;
      border-radius: 5px;
      overflow-y: auto;
      padding: 16px;

      .category-default {
        padding: 12px 16px;
        margin-bottom: 12px;
        font-size: 12px;
        line-height: 30px;
        color: #172554; /* paint_12:726 */
      }

      .category-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 16px;
        margin-bottom: 4px;
        background: #14B8A6; /* paint_119:12002 */
        border: 1px dashed #0F766E; /* paint_12:01414 */
        border-radius: 5px;
        opacity: 0.4;
        transition: all 0.2s;

        &:hover {
          opacity: 0.6;
        }

        .category-info {
          display: flex;
          align-items: center;
          font-size: 12px;
          line-height: 42px;
          color: #172554;

          .indent {
            color: #475569; /* paint_11:1834 */
            margin-right: 4px;
          }

          .category-name {
            margin-right: 8px;
          }

          .category-count {
            color: #475569;
          }
        }

        .category-actions {
          display: flex;
          gap: 8px;

          :deep(.cuplayer-button) {
            height: 26px;
            padding: 0 12px;
            background: #F1F5F9; /* paint_119:19746 */
            border: 1px dashed #14B8A6; /* paint_122:11471 */
            border-radius: 3px;
            font-size: 14px;
            font-weight: 500;
            color: #475569;

            &:hover {
              background: #E2E8F0;
            }
          }
        }
      }
    }
  }
}

// 弹窗样式调整
:deep(.plv-dialog) {
  .plv-dialog__body {
    padding: 24px;
  }

  .plv-form-item {
    margin-bottom: 20px;
  }
}
</style>
