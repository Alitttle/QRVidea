<template>
  <max-div>
    <section-list
      v-if="channelBox && channelBox.setting"
      class="c-origin-box__section"
      :title="channelBox.setting.boxTitle"
      :description="channelBox.setting.boxDescription"
      mini-concise
    >
      <video-column
        ref="videoColumnRef"
        :classify-id="channelBox.channelBoxId"
        :classify-type="ClassifyType.ChannelBox"
        :default-list="channelBox.videos?.list || []"
        :default-no-more="defaultNoMore"
        default-layout-type="grid"
        :sort-type="sortType"
        :page-size="12"
        :ratio="channelBox.setting?.thumbnailRatio || ThumbnailRatio.Ratio169"
      />
    </section-list>
  </max-div>
</template>

<script setup lang="ts">
import SectionList from "~/components/common/section-list/index.vue";
import VideoColumn from "~/components/video/video-column/video-column.vue";
import type { ChannelBoxInfo } from "~/interface/brand-channel";
import type { SortType } from "~/components/common/sort-switch/types";
import { ClassifyType } from "~/interface/classify";
import { useWindowScroll } from "~/hooks/use-window/use-window-scroll";
import { ThumbnailRatio } from "~/interface/box-type";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import MaxDiv from "~/components/max-div/index.vue";

const props = defineProps({
  channelBox: PropUtils.object<ChannelBoxInfo>().isRequired,
});

const channelBox = computed(() => props.channelBox);

const sortType = ref<SortType>("curated");

const defaultNoMore = computed(() => {
  const videos = channelBox.value?.videos;
  if (!videos || !Array.isArray(videos.list)) {
    return false;
  }
  if (typeof videos.total !== "number") {
    return false;
  }
  return videos.list.length >= videos.total;
});

const videoColumnRef = ref<InstanceType<typeof VideoColumn>>();

useWindowScroll(
  () => {
    videoColumnRef.value?.getNextList();
  },
  {
    nearBottom: true,
  },
);
</script>

<style lang="scss">
.c-origin-box__section {
  padding: 64px 0;
}

.p-category-page__info {
  background: #fff;
  border-radius: 4px;
  padding: 16px 32px;
}

.p-category-page__info-title {
  line-height: 40px;
  font-size: 18px;
  margin: 0;
}

.p-category-page__info-description {
  margin-top: 8px;
}

.g-layout--middle {
  .p-category-page__info {
    padding: 16px 24px;
  }
}

.g-layout--mini {
  .c-origin-box__section {
    padding: 48px 0;
  }

  .p-category-page__info {
    padding: 12px;
  }

  .p-category-page__info-title {
    line-height: 22px;
    font-size: 14px;
  }
}
</style>
