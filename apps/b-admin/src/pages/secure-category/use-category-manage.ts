import {
  addSecureVideoCataApi,
  changeCataSettingApi,
  deleteCataApi,
  getCataSettingApi,
  moveCataApi,
  updateCataApi
} from '@/apis/secure-category';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import { categoryListStore } from './use-category-list';
import { reactive, ref } from 'vue';
import { VideoCategoryTree } from '@/types/secure-video';
import { useI18n } from '@/intl/i18n';
import { localizeVideoCategoryLabel } from '@/tools/localize-video-category-label';

export const useCategoryManageHook = () => {
  const { t } = useI18n();
  /**
   * 分类基本数据
   */
  const state = reactive({
    selectedCategory: '',
    selectedCategoryName: '',
    selectedNode: {} as VideoCategoryTree
  });

  function handleNodeClick(data: VideoCategoryTree) {
    state.selectedCategory = String(data.id);
    state.selectedCategoryName = localizeVideoCategoryLabel(
      data.id,
      data.label
    );
    state.selectedNode = data;
  }

  function getNodeLabel(data: VideoCategoryTree) {
    return localizeVideoCategoryLabel(data.id, data.label);
  }

  function showSource(data: VideoCategoryTree) {
    return (
      data.cataProfile?.status === 'Y' && data.cataProfile?.ext?.keepsource
    );
  }

  // 新增/修改分类
  const addOrModifyCategoryState = ref({
    type: 'add',
    dialogTitle: '',
    dialogVisible: false,
    cataid: '',
    categoryName: ''
  });

  /**
   * 新增/修改分类
   * @param cataid
   */
  async function handleAddOrModifyCategory(
    cataid: string,
    options?: {
      type?: 'add' | 'modify';
      categoryName?: string;
    }
  ) {
    const { type = 'add', categoryName = '' } = options || {};
    addOrModifyCategoryState.value.dialogVisible = true;
    addOrModifyCategoryState.value.cataid = cataid;
    addOrModifyCategoryState.value.type = type;
    addOrModifyCategoryState.value.categoryName = categoryName;
    if (type === 'add') {
      addOrModifyCategoryState.value.dialogTitle = t(
        'video_category_manage.dialog_add_title'
      );
    } else {
      addOrModifyCategoryState.value.dialogTitle = t(
        'video_category_manage.dialog_modify_title'
      );
    }
  }

  /**
   * 确定新增/修改分类
   * @returns
   */
  async function ensureAddOrModifyCategory() {
    const newCategoryName = addOrModifyCategoryState.value.categoryName;
    if (!newCategoryName) {
      Toast.warning(t('video_category_manage.toast_enter_name'));
      return;
    }
    let res;
    if (addOrModifyCategoryState.value.type === 'add') {
      const parentid = Number(addOrModifyCategoryState.value.cataid) || 1;
      res = await addSecureVideoCataApi({
        cataname: newCategoryName,
        parentid
      });
    } else {
      res = await updateCataApi(addOrModifyCategoryState.value.cataid, {
        cataname: newCategoryName
      });
    }
    await categoryListStore.refreshList();
    if (addOrModifyCategoryState.value.type === 'add') {
      Toast.success(
        t('video_category_manage.toast_created_ok', { name: newCategoryName })
      );
    } else {
      Toast.success(t('video_category_manage.toast_modify_ok'));
    }
    addOrModifyCategoryState.value.dialogVisible = false;
    addOrModifyCategoryState.value.categoryName = '';
  }

  // 删除分类
  const deleteCategoryState = ref({
    deleteCategoryDialog: false,
    cataid: ''
  });

  function handleDeleteCategory(cataid: string) {
    deleteCategoryState.value.deleteCategoryDialog = true;
    deleteCategoryState.value.cataid = cataid;
  }

  async function ensureDeleteCategory() {
    if (!deleteCategoryState.value.cataid) {
      return Toast.error(t('video_category_manage.toast_select_delete'));
    }
    await deleteCataApi(deleteCategoryState.value.cataid);
    await categoryListStore.refreshList();
    Toast.success(t('video_category_manage.toast_delete_ok'));
    deleteCategoryState.value.deleteCategoryDialog = false;
  }

  // 移动分类
  const moveCategoryState = ref({
    dialogVisible: false,
    cataid: ''
  });

  function handleMoveCategory(cataid: string) {
    moveCategoryState.value.dialogVisible = true;
    moveCategoryState.value.cataid = cataid;
  }

  async function ensureMoveCategory(data: VideoCategoryTree) {
    if (!moveCategoryState.value.dialogVisible) {
      return Toast.error(t('video_category_manage.toast_select_move'));
    }
    await moveCataApi(moveCategoryState.value.cataid, {
      destCataid: String(data.id)
    });
    Toast.success(t('video_category_manage.toast_move_ok'));
    await categoryListStore.refreshList();
    moveCategoryState.value.dialogVisible = false;
    moveCategoryState.value.cataid = '';
  }

  // 分类属性设置
  const categoryPropState = ref({
    dialogVisible: false,
    cataid: '',
    isSettings: false,
    keepSource: false
  });

  // 分类属性设置
  async function handleCategoryProps(cataid: string) {
    const targetCategory =
      categoryListStore.categoryListState.flatCategoryTree.find(
        (item) => String(item.id) === cataid
      );
    const result = targetCategory?.cataProfile;
    categoryPropState.value.cataid = cataid;
    categoryPropState.value.isSettings =
      (result && result.status === 'Y') || false;
    categoryPropState.value.keepSource =
      (result && result.ext && Number(result.ext.keepsource) > 0) || false;
    categoryPropState.value.dialogVisible = true;
  }

  // 保存分类属性设置
  async function ensureSaveChangeCategoryProps() {
    await changeCataSettingApi(categoryPropState.value.cataid, {
      isSettings: categoryPropState.value.isSettings,
      keepSource: categoryPropState.value.keepSource
    });
    Toast.success(t('video_category_manage.toast_save_ok'));
    categoryPropState.value.dialogVisible = false;
    // 更新列表中更改的分类设置
    await categoryListStore.refreshList();
  }

  return {
    state,
    addOrModifyCategoryState,
    deleteCategoryState,
    categoryPropState,
    handleNodeClick,
    getNodeLabel,
    showSource,
    handleAddOrModifyCategory,
    ensureAddOrModifyCategory,
    handleDeleteCategory,
    ensureDeleteCategory,
    handleCategoryProps,
    ensureSaveChangeCategoryProps,
    moveCategoryState,
    handleMoveCategory,
    ensureMoveCategory
  };
};
