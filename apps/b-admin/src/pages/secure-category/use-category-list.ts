import { getSecureVideoCataListApi } from '@/apis/secure-category';
import { convertCategoryToTree, flattenCategoryTree } from '@/tools/common';
import { VideoCategory, VideoCategoryTree } from '@/types/secure-video';
import { reactive } from 'vue';

// 定义函数类型
export interface GetSecureVideoCataList {
  (needFlat: true, needNew?: boolean): Promise<VideoCategory[]>;
  (needFlat: false, needNew?: boolean): Promise<VideoCategory>;
  (
    needFlat: boolean,
    needNew?: boolean
  ): Promise<VideoCategory | VideoCategory[]>;
}

const categoryListState = reactive({
  // 是否初始化列表
  isInit: false,
  // 分类列表
  secureVideoCataList: {} as VideoCategory,
  // 扁平化的分类列表
  flatSecureVideoCataList: [] as VideoCategory[],
  // 分类树
  categoryTree: [] as VideoCategoryTree[],
  // 扁平化的分类树
  flatCategoryTree: [] as VideoCategoryTree[],
  // 源文件播放映射
  sourcePlayMap: new Map<string, boolean>()
});

/**
 * 获取分类列表
 * @param needFlat 是否需要扁平化
 * @param needNew 是否需要新列表
 * @returns
 */
const getSecureVideoCataList = async (needFlat: boolean, needNew: boolean) => {
  if (!needNew) {
    // 不需要新列表
    if (needFlat && categoryListState.flatSecureVideoCataList.length > 0) {
      return categoryListState.flatSecureVideoCataList;
    }
    if (!needFlat && categoryListState.secureVideoCataList) {
      return categoryListState.secureVideoCataList;
    }
  }
  // 需要新列表
  const res = await getSecureVideoCataListApi();
  res.cataid = String(res.cataid);
  // 分类列表
  categoryListState.secureVideoCataList = res as VideoCategory;
  // 转成分类树
  categoryListState.categoryTree = convertCategoryToTree(
    categoryListState.secureVideoCataList
  );
  // 扁平化分类列表
  categoryListState.flatSecureVideoCataList = flattenCategoryTree(
    categoryListState.secureVideoCataList
  );
  // 扁平化的分类树
  categoryListState.flatCategoryTree = convertCategoryToTree(
    categoryListState.flatSecureVideoCataList
  );
  // 源文件播放映射
  await updateSourcePlayMap(categoryListState.categoryTree);

  if (needFlat) {
    return categoryListState.flatSecureVideoCataList;
  }
  return categoryListState.secureVideoCataList;
};

async function _updateSourcePlayMap(item: VideoCategoryTree) {
  if (
    !item.cataProfile ||
    !item.cataProfile.ext ||
    item.cataProfile.status !== 'Y' ||
    !item.cataProfile.ext.keepsource
  ) {
    return;
  }
  categoryListState.sourcePlayMap.set(String(item.id), true);
}

/**
 * 更新源文件映射
 */
async function updateSourcePlayMap(cataList: VideoCategoryTree[]) {
  for (const item of cataList) {
    _updateSourcePlayMap(item);
    if (item.children) {
      updateSourcePlayMap(item.children);
    }
  }
}

/**
 * 刷新列表
 */
async function refreshList() {
  await getSecureVideoCataList(true, true);
}

/**
 * 初始化列表
 */
async function initList() {
  if (categoryListState.isInit) {
    return;
  }
  await refreshList();
  categoryListState.isInit = true;
}

export const categoryListStore = {
  categoryListState,
  refreshList,
  initList
};
