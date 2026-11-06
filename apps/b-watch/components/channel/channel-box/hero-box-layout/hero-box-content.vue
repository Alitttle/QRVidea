<template>
  <!-- 标题在左侧的布局 -->
  <div
    v-if="setting.boxTitlePosition === 'left'"
    class="c-hero-box__content c-hero-box__content--left"
    :class="{
      'c-hero-box__content--is-mini': layoutResponse === LayoutResponse.Mini,
    }"
    :style="$attrs.style as StyleValue"
  >
    <hero-box-text
      :channel-box="channelBox"
      :text-padding="textPadding"
      :cta-style="ctaStyle"
      @cta-click="emit('cta-click')"
    />
    <div
      v-if="setting.isOpenBoxAdditionalContent && mediaList.length > 0"
      class="c-hero-box__media"
      :class="{
        'c-hero-box__media--is-mini--margin-right':
          layoutResponse === LayoutResponse.Mini &&
          channelBox.type === ChannelBoxType.HeroBox &&
          mediaList.length === 1,
      }"
    >
      <hero-addition-list
        :list="mediaList"
        :total-count="mediaTotalCount"
        :ratio="setting.thumbnailRatio"
        :box-type="channelBox.type"
        :addition-type="setting.boxAdditionalContentType"
        :mobile-peek-count="mobilePeekCount"
        :deprioritize-images="deprioritizeMediaImages"
        @more-click="emit('more-click')"
        @preview="emit('preview', $event)"
      />
    </div>
  </div>

  <!-- 标题在右侧的布局 -->
  <div
    v-else-if="setting.boxTitlePosition === 'right'"
    class="c-hero-box__content c-hero-box__content--right"
    :class="{
      'c-hero-box__content--is-mini': layoutResponse === LayoutResponse.Mini,
    }"
    :style="$attrs.style as StyleValue"
  >
    <div
      v-if="setting.isOpenBoxAdditionalContent && mediaList.length > 0"
      class="c-hero-box__media"
      :class="{
        'c-hero-box__media--is-mini--margin-right':
          layoutResponse === LayoutResponse.Mini &&
          channelBox.type === ChannelBoxType.HeroBox &&
          mediaList.length === 1,
      }"
    >
      <hero-addition-list
        :list="mediaList"
        :total-count="mediaTotalCount"
        :ratio="setting.thumbnailRatio"
        :box-type="channelBox.type"
        :addition-type="setting.boxAdditionalContentType"
        :mobile-peek-count="mobilePeekCount"
        :deprioritize-images="deprioritizeMediaImages"
        @more-click="$emit('more-click')"
        @preview="$emit('preview', $event)"
      />
    </div>
    <hero-box-text
      :channel-box="channelBox"
      :text-padding="textPadding"
      :cta-style="ctaStyle"
      @cta-click="$emit('cta-click')"
    />
  </div>

  <!-- 标题在顶部的布局 -->
  <div
    v-else
    class="c-hero-box__content c-hero-box__content--center"
    :class="{
      'c-hero-box__content--is-mini': layoutResponse === LayoutResponse.Mini,
    }"
    :style="$attrs.style as StyleValue"
  >
    <hero-box-text
      :channel-box="channelBox"
      :text-padding="textPadding"
      :cta-style="ctaStyle"
      @cta-click="$emit('cta-click')"
    />
    <div
      v-if="setting.isOpenBoxAdditionalContent && mediaList.length > 0"
      class="c-hero-box__media"
      :class="{
        'c-hero-box__media--is-mini--margin-right':
          layoutResponse === LayoutResponse.Mini &&
          channelBox.type === ChannelBoxType.HeroBox &&
          mediaList.length === 1,
      }"
    >
      <hero-addition-list
        :list="mediaList"
        :total-count="mediaTotalCount"
        :ratio="setting.thumbnailRatio"
        :box-type="channelBox.type"
        :is-title-top="true"
        :addition-type="setting.boxAdditionalContentType"
        :deprioritize-images="deprioritizeMediaImages"
        :mobile-peek-count="
          channelBox.type === ChannelBoxType.HeroBox ? mobilePeekCount : 1.7
        "
        @more-click="$emit('more-click')"
        @preview="$emit('preview', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { StyleValue } from "vue";
import HeroBoxText from "./hero-box-text.vue";
import HeroAdditionList from "~/components/video/video-column/hero-addition-list.vue";
import type { ChannelBoxInfo } from "~/interface/brand-channel";
import {
  ChannelBoxType,
  type HeroBoxSetting,
  TitlePosition,
} from "~/interface/box-type";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import { useBoxStyle } from "~/components/video/video-column/use-box-style";

const props = defineProps({
  channelBox: PropUtils.object<ChannelBoxInfo>().isRequired,
  mediaList: PropUtils.array<any>().isRequired,
  mediaTotalCount: PropUtils.number.def(0),
  deprioritizeMediaImages: PropUtils.bool.def(false),
});

const emit = defineEmits(["more-click", "preview", "cta-click"]);

const layoutStore = useLayoutStore();
const { layoutResponse } = storeToRefs(layoutStore);

const setting = computed(() => props.channelBox.setting as HeroBoxSetting);

const { textPadding } = useBoxStyle({
  list: props.channelBox.videos?.list || [],
  totalCount: props.mediaTotalCount,
  ratio: setting.value.thumbnailRatio,
  isTitleTop: setting.value.boxTitlePosition === TitlePosition.Top,
  boxType: props.channelBox.type,
});

const ctaStyle = computed(() => ({
  backgroundColor: setting.value.ctaButtonColor,
  color: setting.value.ctaButtonTextColor,
}));

const mobilePeekCount = computed(() => (props.mediaList.length >= 2 ? 1.3 : 1));
</script>

<style lang="scss" scoped>
.c-hero-box__content {
  display: flex;
  align-items: center;
  position: relative;
  z-index: 1;

  &--left {
    flex-direction: row;
    gap: 40px;
  }

  &--right {
    flex-direction: row;
    gap: 40px;
  }

  &--center {
    flex-direction: column;
    gap: 30px;
    text-align: center;
  }
}

.c-hero-box__media {
  flex: 1;
  width: 100%;
  max-width: 50%;
  text-align: center;

  .c-hero-box__content--center & {
    max-width: 100%;
  }
}

.c-hero-box__content--is-mini {
  flex-direction: column !important;
  gap: 20px;
  text-align: center;

  .c-hero-box__media {
    width: 100%;
    max-width: 100%;
  }
}

.c-hero-box__media--is-mini--margin-right {
  margin-right: 16px;
}

@media (max-width: 749px) {
  .c-hero-box__content {
    flex-direction: column !important;
    gap: 20px;
    text-align: center;
  }

  .c-hero-box__media {
    width: 100%;
    max-width: 100%;
  }
}
</style>
