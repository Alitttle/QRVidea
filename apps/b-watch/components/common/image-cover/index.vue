<template>
  <div class="c-image-cover">
    <image-render
      v-if="needImageBg"
      class="c-image-cover__bg"
      :src="src"
      :alt="alt"
      :width="width"
      :height="height"
      :sizes="sizes"
      :use-webp="useWebp"
      :loading="bgLoading"
      :decoding="DecodingAction.async"
      :fetch-priority="bgFetchPriority"
      :bg-color="bgColor"
    />

    <image-render
      class="c-image-cover__inner"
      :class="{
        'c-image-cover__inner--show': showInner,
        'c-image-cover__inner--placeholder': !showInner,
      }"
      :src="src"
      :alt="alt"
      :width="width"
      :height="height"
      :sizes="sizes"
      :use-webp="useWebp"
      :loading="loading"
      :decoding="decoding"
      :fetch-priority="fetchPriority"
      :bg-color="innerBgColor"
      @loaded="onLoaded"
    />
  </div>
</template>

<script setup lang="ts">
import ImageRender from "~/components/common/image/image-render.vue";
import {
  DecodingAction,
  FetchPriority,
  LoadingAction,
} from "~/components/common/image/types";
import type { ChannelRatioType } from "~/interface/brand-channel";
import { PropUtils } from "~/utils/vue-utils/props-utils";

const props = defineProps({
  src: PropUtils.string,
  width: PropUtils.number,
  height: PropUtils.number,
  useWebp: PropUtils.bool.def(true),
  alt: PropUtils.string,
  bgColor: PropUtils.string,
  loading: PropUtils.oneOf([LoadingAction.lazy, LoadingAction.eager]).def(
    LoadingAction.lazy,
  ),
  decoding: PropUtils.oneOf([
    DecodingAction.async,
    DecodingAction.auto,
    DecodingAction.sync,
  ]).def(DecodingAction.async),
  fetchPriority: PropUtils.oneOf([
    FetchPriority.high,
    FetchPriority.auto,
    FetchPriority.low,
  ]).def(FetchPriority.auto),
  sizes: PropUtils.string,
  /** 显示比例 */
  ratio: PropUtils.oneOfType<ChannelRatioType>([String]).def("16:9"),
  needImageBg: PropUtils.bool.def(true),
});

const showInner = ref(false);
const bgLoading = computed(() => {
  return props.loading === LoadingAction.eager
    ? LoadingAction.eager
    : LoadingAction.lazy;
});
const bgFetchPriority = computed(() => {
  return props.fetchPriority === FetchPriority.high
    ? FetchPriority.high
    : props.fetchPriority === FetchPriority.low
      ? FetchPriority.low
      : FetchPriority.auto;
});
const innerBgColor = computed(() => {
  if (props.needImageBg) {
    return undefined;
  }

  return props.bgColor;
});

function onLoaded(_data: { width: number; height: number }) {
  showInner.value = true;
}
</script>

<style lang="scss">
.c-image-cover {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
}

.c-image-cover__bg {
  width: calc(100% + 14px);
  height: calc(100% + 14px);
  position: absolute;
  top: -7px;
  left: -7px;
  object-fit: cover;
  filter: blur(10px);
}

.c-image-cover__inner {
  opacity: 0;
}

.c-image-cover__inner--placeholder {
  position: absolute;
  width: 100%;
  height: 100%;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  opacity: 1;
}

.c-image-cover__inner--show {
  position: absolute;
  width: 100%;
  height: 100%;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  opacity: 1;
}
</style>
