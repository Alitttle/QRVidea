<template>
  <div
    ref="columnRef"
    class="c-video-column"
  >
    <!-- 瀑布流布局 -->
    <waterfall-list
      v-if="renderLayoutType === 'waterfall'"
      :video-list="videoList"
      :is-no-more="isNoMore"
      :default-count="waterfallDefaultCount"
      :ratio="ratio"
      :extra-query="extraQuery"
      @to-next="getNextList"
    />

    <!-- 轮播布局 -->
    <swiper-list
      v-if="renderLayoutType === 'swiper'"
      :video-list="videoList"
      :ratio="ratio"
      :large-slides-per-view="largeSlidesPerView"
      :extra-query="extraQuery"
      @to-next="getNextList"
    />

    <!-- 宫格布局 -->
    <grid-list
      v-if="renderLayoutType === 'grid'"
      :video-list="videoList"
      :ratio="ratio"
      :extra-query="extraQuery"
    />

    <!-- 单列布局 -->
    <single-list
      v-if="renderLayoutType === 'single'"
      :video-list="videoList"
      :extra-query="extraQuery"
    />
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
import { videoColumnTypes, type CustomNextFunc } from './types';
import { sortTypes } from '~/components/common/sort-switch/types';
import { useOffsetList, type ListResponse } from '~/hooks/use-pagination/use-offset-list';
import { useAxios, useAxiosArgs } from '~/hooks/use-request-api/use-axios';
import { useWindowScroll } from '~/hooks/use-window/use-window-scroll';
import type { ChannelRatioType } from '~/interface/brand-channel';
import type { ClassifyType } from '~/interface/classify';
import type { VideoBasicInfo } from '~/interface/video';
import { LayoutResponse } from '~/stores/use-layout-store';
import { emitFunc } from '~/utils/vue-utils/emit-utils';
import { PropUtils } from '~/utils/vue-utils/props-utils';
import { useProjectEnv } from '~/hooks/use-project-env';

const GridList = defineAsyncComponent(() => import('./grid-list.vue'));
const SingleList = defineAsyncComponent(() => import('./single-list.vue'));
const SwiperList = defineAsyncComponent(() => import('./swiper-list.vue'));
const WaterfallList = defineAsyncComponent(() => import('./waterfall-list.vue'));

const props = defineProps({
  classifyId: PropUtils.number,
  /** 分类类型 */
  classifyType: PropUtils.enum<ClassifyType>(),
  /** 默认视频列表 */
  defaultList: PropUtils.array<VideoBasicInfo>().def([]),
  /** 默认是否没有更多视频 */
  defaultNoMore: PropUtils.bool.def(false),
  /** 布局类型 */
  layoutType: PropUtils.oneOf(videoColumnTypes),
  /** 默认布局类型 */
  defaultLayoutType: PropUtils.oneOf(videoColumnTypes).def('swiper'),
  /** 排序类型 */
  sortType: PropUtils.oneOf(sortTypes),
  /** 每页视频数量 */
  pageSize: PropUtils.number.def(8),
  /** 自定义请求 next */
  customNext: PropUtils.func<CustomNextFunc>(),
  /** 瀑布流默认显示的数量 */
  waterfallDefaultCount: PropUtils.looseNumber,
  /** 显示比例 */
  ratio: PropUtils.oneOfType<ChannelRatioType>([String]),
  /** 大屏幕下每页显示的视频数量 */
  largeSlidesPerView: PropUtils.number.def(4),
});

const emit = defineEmits({
  'request-callback': emitFunc<void>(),
});

const layoutStore = useLayoutStore();

const { getProjectEnv } = useProjectEnv();

const { getKingswayApi } = useAxios(useAxiosArgs(getProjectEnv));

const extraQuery = computed(() => {
  return {
    cid: props.classifyId
  }
});

const renderLayoutType = computed(() => {
  if (props.layoutType) {
    return props.layoutType;
  }

  if (layoutStore.layoutResponse === LayoutResponse.Mini) {
    return 'waterfall';
  }

  return props.defaultLayoutType;
});

/** 视频列表 */
const videoList = ref<VideoBasicInfo[]>([...props.defaultList]);

/** 是否没有更多视频 */
const isNoMore = ref(props.defaultNoMore);

const columnRef = ref<HTMLDivElement>();

/** 检查当前节点是否在可视区域内 */
function checkVisible() {
  if (!columnRef.value) {
    return;
  }

  const elem = columnRef.value;
  const rect = elem.getBoundingClientRect();
  const windowHeight = window.innerHeight;
  const offset = 100;
  const isVisible = rect.top < windowHeight + offset && rect.bottom > -offset;

  // 当前没有视频，并且没有更多视频，则懒加载获取视频列表
  if (isVisible && videoList.value.length === 0 && !isNoMore.value) {
    getNextList();
  }
}

const { getNextList } = useOffsetList(async (params) => {
  const reqParams = {
    classifyId: props.classifyId,
    classifyType: props.classifyType,
    sortType: props.sortType,
    size: params.size,
    offset: params.offset,
  };

  if (props.customNext) {
    return props.customNext(reqParams);
  }

  const { data } = await getKingswayApi().get<ListResponse<VideoBasicInfo>>('/brand-channel/get-more-video-list', {
    params: reqParams,
  });

  return data;
}, {
  list: videoList,
  isNoMore,
  size: props.pageSize,
  requestCallback: () => {
    emit('request-callback');
  },
});

watch(
  () => props.sortType,
  () => {
    videoList.value = [];
    isNoMore.value = false;
    getNextList();
  },
);

onMounted(() => {
  // mounted 下获取的尺寸不一定准确，这里延迟 500ms 后再检查
  setTimeout(() => {
    checkVisible();
  }, 500);
});

useWindowScroll(checkVisible);

defineExpose({
  getNextList,
});
</script>
