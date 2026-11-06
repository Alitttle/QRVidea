import { VideoCategoryTree } from '@/types/secure-video';
import { computed, ref } from 'vue';

export function useUploadVideo() {
  const videoCategory = ref('1');
  /** 非默认目录时来自选择器；默认目录展示名由页面用 i18n 计算 */
  const categoryName = ref('');
  const luping = ref(false);
  const videoWatermark = ref(false);
  const selectCategoryVisible = ref(false);

  function selectCategory(category: VideoCategoryTree) {
    videoCategory.value = category.id;
    categoryName.value = category.label;
    selectCategoryVisible.value = false;
  }

  function resetSelect() {
    videoCategory.value = '1';
    categoryName.value = '';
  }

  return {
    videoCategory,
    luping,
    videoWatermark,
    categoryName,
    selectCategoryVisible,
    selectCategory,
    resetSelect
  };
}
