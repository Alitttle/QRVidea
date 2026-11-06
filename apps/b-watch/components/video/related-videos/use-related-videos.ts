import type { CustomNextFunc } from "../video-column/types";
import {
  useOffsetList,
  type ListResponse,
} from "~/hooks/use-pagination/use-offset-list";
import { useProjectEnv } from "~/hooks/use-project-env";
import { useRequestApi } from "~/hooks/use-request-api";
import { useAxios, useAxiosArgs } from "~/hooks/use-request-api/use-axios";
import type { ChannelBoxBasic } from "~/interface/brand-channel";
import { ClassifyType } from "~/interface/classify";
import type { VideoBasicInfo } from "~/interface/video";
import { PropUtils, type VueProps } from "~/utils/vue-utils/props-utils";

export interface RelatedVideoInfo {
  /** 是否开启相关视频 */
  isOpenRelatedVideo: boolean;
  /** 全部视频 */
  all?: {
    total: number;
    list: VideoBasicInfo[];
  };
  /** 分类信息 */
  category: {
    list: ChannelBoxBasic[];
    total: number;
  };
}

interface CategoryTabInfo {
  /** 盒子 id */
  channelBoxId: number;
  /** 排序 */
  order: number;
  /** 分类信息 */
  classify: {
    /** 分类 id */
    classifyId: number;
    /** 分类名称 */
    classifyName: string;
    /** 分类类型 */
    classifyType: string;
  };
  /** 分类类型（用于组件） */
  classifyType?: ClassifyType;
}

export const relatedVideosProps = () => ({
  videoId: PropUtils.string.isRequired,
});

export const useRelatedVideos = (options: {
  props: VueProps<typeof relatedVideosProps>;
}) => {
  const { getProjectEnv } = useProjectEnv();

  const { getKingswayApi } = useAxios(useAxiosArgs(getProjectEnv));

  const { props } = options;

  const route = useRoute();

  const channelBoxIdFromQuery = computed(() => {
    const raw = route.query.cid ?? route.query.channelBoxId;
    const value = Array.isArray(raw) ? raw[0] : raw;
    const num = Number(value);
    return Number.isFinite(num) ? num : undefined;
  });

  const { t } = useI18n();

  const relatedInfo = ref<RelatedVideoInfo>();

  const allClassifyId = ref(0);

  const categoryList = ref<CategoryTabInfo[]>([]);
  const categoryNoMore = ref(false);

  const { getNextList: getNextCategoryList } = useOffsetList(
    async (params) => {
      const { data } = await getKingswayApi().get<ChannelBoxBasic[]>(
        "/vod/player/more-related-classify",
        {
          params: {
            size: params.size,
            offset: params.offset,
            videoId: props.videoId,
          },
        },
      );

      return {
        list: data,
      };
    },
    {
      list: categoryList,
      isNoMore: categoryNoMore,
    },
  );

  const categoryTabs = computed<CategoryTabInfo[]>(() => {
    const allTab: CategoryTabInfo = {
      channelBoxId: allClassifyId.value,
      order: 0,
      classify: {
        classifyId: allClassifyId.value,
        classifyName: t("video.all"),
        classifyType: "all",
      },
    };

    const tabs = categoryList.value.map<CategoryTabInfo>((item) => {
      return {
        ...item,
        classifyType:
          (item.classify.classifyType as ClassifyType) ||
          ClassifyType.ChannelBox,
      };
    });

    // 没有来源 id，保持 All 在最前
    if (!channelBoxIdFromQuery.value) {
      return [allTab, ...tabs];
    }

    const targetIdx = tabs.findIndex(
      (item) => item.channelBoxId === channelBoxIdFromQuery.value,
    );

    if (targetIdx === -1) {
      return [allTab, ...tabs];
    }

    const target = tabs[targetIdx];
    const others = tabs.filter((_item, idx) => idx !== targetIdx);

    // 来源分类置顶，其次 All，其余保持原有顺序
    return [target, allTab, ...others];
  });

  const currentCategory = ref<CategoryTabInfo>();

  const defaultList = ref<VideoBasicInfo[]>([]);
  const defaultNoMore = ref(false);

  const { request: getRelatedInfo } = useRequestApi(async () => {
    const videoId = props.videoId?.trim();
    if (!videoId) {
      return;
    }
    const { data } = await getKingswayApi().get<RelatedVideoInfo>(
      `/vod/player/related/${videoId}`,
      {
        params: {
          channelBoxId: channelBoxIdFromQuery.value,
        },
      },
    );
    // 将 ChannelBoxBasic[] 转换为 CategoryTabInfo[]
    categoryList.value = data.category.list;
    categoryNoMore.value = data.category.list.length >= data.category.total;
    // 默认选中：来源分类优先，否则 All
    const matchedCategory = categoryTabs.value.find(
      (item) => item.channelBoxId === channelBoxIdFromQuery.value,
    );
    currentCategory.value = matchedCategory || categoryTabs.value[0];
    if (matchedCategory) {
      // 来源分类：使用分类列表，由子组件自动触发加载
      defaultList.value = [];
      defaultNoMore.value = false;
    } else if (data.all) {
      defaultList.value = data.all.list;
      defaultNoMore.value = data.all.list.length >= data.all.total;
    }
    relatedInfo.value = data;
  });

  const customNext: CustomNextFunc = async (params) => {
    if (params.classifyId === allClassifyId.value) {
      const { data } = await getKingswayApi().get<ListResponse<VideoBasicInfo>>(
        "/vod/player/more-all-related-videos",
        {
          params: {
            videoId: props.videoId,
            size: params.size,
            offset: params.offset,
          },
        },
      );

      return data;
    }

    const { data } = await getKingswayApi().get<ListResponse<VideoBasicInfo>>(
      "/brand-channel/get-more-video-list",
      {
        params,
      },
    );

    return data;
  };

  const handleTabClick = (category: CategoryTabInfo) => {
    defaultList.value = [];
    defaultNoMore.value = false;
    currentCategory.value = category;
  };

  onMounted(() => {
    if (props.videoId?.trim()) {
      getRelatedInfo();
    }
  });

  watch(
    () => props.videoId,
    (videoId, prev) => {
      if (videoId?.trim() && videoId !== prev) {
        getRelatedInfo();
      }
    },
  );

  return {
    categoryTabs,
    currentCategory,
    relatedInfo,
    defaultList,
    defaultNoMore,
    customNext,
    handleTabClick,
    getNextCategoryList,
  };
};
