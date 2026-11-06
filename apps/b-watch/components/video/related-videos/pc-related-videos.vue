<template>
  <div
    v-if="relatedInfo && relatedInfo.isOpenRelatedVideo"
    class="p-pc-video-layout__container c-pc-related-videos"
  >
    <div class="p-pc-video-layout__container-title">
      {{ $t("video.relatedVideos") }}
    </div>
    <div
      ref="categoryTabsRef"
      class="c-pc-related-videos__tabs g-hide-scrollbar"
    >
      <div
        v-for="tab in categoryTabs"
        :key="`tab-${tab.classify.classifyId}`"
        class="c-pc-related-videos__tabs-item"
        :class="{
          'is-active':
            tab.classify.classifyId === currentCategory?.classify.classifyId,
        }"
        @click="handleTabClick(tab)"
      >
        {{ tab.classify.classifyName }}
      </div>
    </div>

    <div ref="videoListRef" class="c-pc-related-videos__list">
      <video-column
        v-if="currentCategory"
        ref="videoColumnRef"
        :key="`column-${currentCategory.classify.classifyId}`"
        :classify-id="currentCategory.classify.classifyId"
        :classify-type="currentCategory.classifyType"
        :default-list="defaultList"
        :default-no-more="defaultNoMore"
        layout-type="single"
        :custom-next="customNext"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import VideoColumn from "../video-column/video-column.vue";
import { relatedVideosProps, useRelatedVideos } from "./use-related-videos";
import { useScrollLoad } from "~/hooks/use-scroll/use-scroll-load";

const props = defineProps(relatedVideosProps());

const {
  relatedInfo,
  defaultList,
  defaultNoMore,
  categoryTabs,
  currentCategory,
  handleTabClick,
  customNext,
  getNextCategoryList,
} = useRelatedVideos({
  props,
});

const videoColumnRef = ref<InstanceType<typeof VideoColumn>>();

const { scrollRef: videoListRef } = useScrollLoad({
  nextCallback: () => {
    videoColumnRef.value?.getNextList();
  },
});

const { scrollRef: categoryTabsRef } = useScrollLoad({
  nextCallback: () => {
    getNextCategoryList();
  },
  direction: "horizontal",
});

defineExpose({
  isOpenRelatedVideo: computed(() => relatedInfo.value?.isOpenRelatedVideo),
});
</script>

<style lang="scss">
.c-pc-related-videos {
  padding-bottom: 0;
}

.c-pc-related-videos__tabs {
  margin-bottom: 16px;
  display: flex;
  flex-wrap: nowrap;
  overflow-x: auto;
  padding-left: var(--horizontal-padding);
  padding-right: var(--horizontal-padding);
}

.c-pc-related-videos__tabs-item {
  height: 42px;
  line-height: 42px;
  padding: 0 12px;
  white-space: nowrap;
  cursor: pointer;
  opacity: 0.6;
  position: relative;

  &.is-active {
    color: var(--brand-color);
    opacity: 1;

    &::after {
      content: "";
      position: absolute;
      left: 50%;
      bottom: 0;
      transform: translateX(-50%);
      height: 4px;
      border-radius: 2px;
      width: 32px;
      background-color: var(--brand-color);
    }
  }

  & + & {
    margin-left: 12px;
  }
}

.c-pc-related-videos__list {
  padding: 0 var(--horizontal-padding);
  max-height: 580px;
  overflow-y: auto;

  .c-video-column {
    padding-bottom: var(--vertical-padding);
  }
}
</style>
