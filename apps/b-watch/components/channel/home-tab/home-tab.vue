<template>
  <section-list
    v-if="channelHomeTab?.isOpen"
    class="c-home-tab"
    :title="$t('homeTab.title')"
    :more-to="{
      name: RouterName.VideoAll,
    }"
    :more-text="$t('homeTab.videos')"
  >
    <h3 v-if="classifyData.showForYou">{{ $t("homeTab.forYou") }}</h3>

    <video-column
      :classify-id="classifyData.classifyId"
      :classify-type="classifyData.classifyType"
      :default-list="channelHomeTab.list"
      :default-no-more="classifyData.defaultNoMore"
      :waterfall-default-count="6"
      :large-slides-per-view="channelHomeTab.ratio === '16:9' ? 3 : 4"
      :ratio="channelHomeTab.ratio"
    />
  </section-list>
</template>

<script setup lang="ts">
import SectionList from "~/components/common/section-list/index.vue";
import VideoColumn from "~/components/video/video-column/video-column.vue";
import { ClassifyType } from "~/interface/classify";
import { RouterName } from "~/router/router-name";

const channelStore = useChannelStore();
const { brandChannel } = storeToRefs(channelStore);

const classifyData = computed(() => {
  if (
    !channelHomeTab.value?.isOpenForYou ||
    channelHomeTab.value?.list?.length === 0
  ) {
    return {
      showForYou: false,
      classifyId: brandChannel.value?.brandChannelId,
      classifyType: ClassifyType.ChannelVideos,
      defaultNoMore: false,
    };
  }
  return {
    showForYou: true,
    classifyId: channelHomeTab.value?.channelHomeTabId,
    classifyType: ClassifyType.ChannelBox,
    defaultNoMore:
      channelHomeTab.value?.list?.length >= channelHomeTab.value?.total,
  };
});

const channelHomeTab = computed(() => {
  // @ts-ignore
  return brandChannel.value?.channelHomeTab;
});
</script>

<style lang="scss">
.c-home-tab {
  h3 {
    font-size: 16px;
    margin: 0 0 16px;
    line-height: 24px;
  }
}

.g-layout--mini {
  .c-home-tab {
    h3 {
      font-size: 14px;
      line-height: 22px;
      margin-bottom: 12px;
    }
  }
}
</style>
