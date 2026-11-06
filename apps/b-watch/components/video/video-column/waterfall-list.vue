<template>
  <div class="c-video-column__waterfall-list">
    <div class="c-video-column__waterfall-list__left">
      <grid-video-card
        v-for="item in leftRenderList"
        :key="item.videoId"
        class="c-video-column__waterfall-item"
        :video-info="item"
        :ratio="ratio"
        :extra-query="extraQuery"
      />
    </div>
    <div class="c-video-column__waterfall-list__right">
      <grid-video-card
        v-for="item in rightRenderList"
        :key="item.videoId"
        class="c-video-column__waterfall-item"
        :video-info="item"
        :ratio="ratio"
        :extra-query="extraQuery"
      />
    </div>
  </div>

  <div
    v-if="showMore"
    class="c-video-column__waterfall-list__more"
    @click="onClickMore"
  >
    {{ $t("common.more2") }}
    <kv-icon-arrow-down />
  </div>
</template>

<script setup lang="ts">
import { KvIconArrowDown } from "~/components/component-icons/map";
import type { VideoBasicInfo } from "~/interface/video";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import GridVideoCard from "~/components/video/video-card/grid-video-card.vue";
import { emitFunc } from "~/utils/vue-utils/emit-utils";
import type { ChannelRatioType } from "~/interface/brand-channel";

const props = defineProps({
  /** 显示比例 */
  ratio: PropUtils.oneOfType<ChannelRatioType>([String]),
  videoList: PropUtils.array<VideoBasicInfo>(),
  isNoMore: PropUtils.bool,
  /** 默认显示的数量 */
  defaultCount: PropUtils.number.def(0),
  /** 路由附带 query（来源 channelBoxId） */
  extraQuery: PropUtils.object<Record<string, string | number | undefined>>(),
});

const emit = defineEmits({
  "to-next": emitFunc<void>(),
});

const isDefaultShow = ref(props.defaultCount > 0);

const renderList = computed(() => {
  if (isDefaultShow.value) {
    return props.videoList.slice(0, props.defaultCount);
  }

  return props.videoList;
});

/** 奇数列 */
const leftRenderList = computed(() => {
  return renderList.value.filter((_item, index) => index % 2 === 0);
});

/** 偶数列 */
const rightRenderList = computed(() => {
  return renderList.value.filter((_item, index) => index % 2 === 1);
});

const showMore = computed(() => {
  if (isDefaultShow.value) {
    return props.videoList.length > props.defaultCount;
  }

  return !props.isNoMore;
});

function onClickMore() {
  if (isDefaultShow.value) {
    isDefaultShow.value = false;
    return;
  }

  emit("to-next");
}

// function onCardLoaded(data: { height: number; elem: HTMLElement }) {
//   const { height, elem } = data;

//   const gap = 1;
//   const rowSpan = Math.ceil(height / gap);

//   elem.style.gridRowEnd = `span ${rowSpan}`; // 动态设置行跨度
// }
</script>

<style lang="scss" scoped>
.c-video-column__waterfall-list {
  min-height: 120px;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0 12px;
}

.c-video-column__waterfall-list__left,
.c-video-column__waterfall-list__right {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.c-video-column__waterfall-list__more {
  display: flex;
  justify-content: center;
  align-items: center;
  color: var(--brand-color);
  font-size: 14px;
  line-height: 22px;
  margin-top: 12px;

  span {
    display: flex;
    margin-left: 4px;
  }
}
</style>
