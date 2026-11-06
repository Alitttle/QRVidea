<template>
  <max-div>
    <section-list
      v-if="channelBox && channelBox.setting"
      class="c-category-box"
      :title="channelBox.setting.boxTitle"
      :more-text="$t('category.all')"
      :more-to="moreTo"
      :title-font="channelBox.setting.boxTitleFont"
      :title-color="channelBox.setting.boxTitleColor"
      :title-font-size="channelBox.setting.boxTitleFontSize"
    >
      <tinymce-content>
        <div
          class="c-category-box__description"
          v-html="channelBox.setting.boxDescription"
        ></div>
      </tinymce-content>
      <video-column
        :classify-id="channelBox.channelBoxId"
        :classify-type="ClassifyType.ChannelBox"
        :default-list="channelBox.videos?.list || []"
        :default-no-more="
          channelBox.videos &&
          channelBox.videos.total <= channelBox.videos.list.length
        "
        :waterfall-default-count="6"
        :large-slides-per-view="slidesPerView"
        :ratio="channelBox.setting?.thumbnailRatio || ThumbnailRatio.Ratio169"
      />
    </section-list>
  </max-div>
</template>

<script setup lang="ts">
import SectionList from "~/components/common/section-list/index.vue";
import VideoColumn from "~/components/video/video-column/video-column.vue";
import { ThumbnailRatio } from "~/interface/box-type";
import type { ChannelBoxInfo } from "~/interface/brand-channel";
import { ClassifyType } from "~/interface/classify";
import { RouterName } from "~/router/router-name";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import MaxDiv from "~/components/max-div/index.vue";
import TinymceContent from "~/components/tinymce-content/index.vue";

const props = defineProps({
  channelBox: PropUtils.object<ChannelBoxInfo>().isRequired,
});

const channelBox = computed(() => props.channelBox);

const slidesPerView = computed(() => {
  if (channelBox.value.setting?.thumbnailRatio === ThumbnailRatio.Ratio169) {
    return 4;
  }
  return 5;
});

const moreTo = computed(() => ({
  name: RouterName.CategoryPage,
  params: { categoryId: channelBox.value.url },
}));
</script>

<style lang="scss" scoped>
.c-category-box {
  padding: 64px 0;
}

.c-category-box__description {
  margin-bottom: 20px;
  font-family: var(--app-font-family);

  :deep(p) {
    font-size: 16px;
    line-height: 26px;
  }
}

.g-layout--mini {
  .c-category-box {
    padding: 48px 0;
  }

  .c-category-box__description {
    :deep(p) {
      font-size: 14px;
      line-height: 22px;
    }
  }
}
</style>
