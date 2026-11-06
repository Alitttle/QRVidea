import type { ChannelCategoryInfo } from "~/interface/brand-channel";

export const useCategoryVideo = () => {
  /**
   * 判断分类视频是否没有更多
   * @param categoryItem 分类信息
   * @returns 是否没有更多
   */
  function categoryVideoIsNoMore(categoryItem: ChannelCategoryInfo) {
    const videos = categoryItem.videos;
    if (
      !videos ||
      !Array.isArray(videos.list) ||
      typeof videos.total !== "number"
    ) {
      return false;
    }
    return videos.list.length >= videos.total;
  }

  return {
    categoryVideoIsNoMore,
  };
};
