<template>
  <img
    v-if="shouldRenderImage"
    v-bind="$attrs"
    ref="imgRef"
    class="c-image-render"
    :srcset="srcSetAttr"
    :sizes="sizesAttr"
    :src="currentSrc"
    :alt="alt"
    :width="width || undefined"
    :height="height || undefined"
    :loading="loadingAttr"
    :decoding="decodingAttr"
    :fetchpriority="fetchPriority"
    :style="{ backgroundColor: bgColor }"
    @load="onLoad"
  />
  <!-- lazy 图片未接近视口前只保留占位节点，避免浏览器过早发起真实图片请求。 -->
  <div
    v-else
    v-bind="$attrs"
    ref="placeholderRef"
    class="c-image-render c-image-render--placeholder"
    :style="{ backgroundColor: bgColor }"
    aria-hidden="true"
  ></div>
</template>

<script setup lang="ts">
import { buildCosImageUrl } from "./url-utils";
import { DecodingAction, FetchPriority, LoadingAction } from "./types";
import { assetConfig } from "~/config";
import { resolveHlsDomain } from "~/utils/hls-domain";
import { emitFunc } from "~/utils/vue-utils/emit-utils";
import { PropUtils } from "~/utils/vue-utils/props-utils";

defineOptions({
  inheritAttrs: false,
});

const hlsDomain = resolveHlsDomain(
  (useRuntimeConfig().public as { vodHlsDomain?: string }).vodHlsDomain,
);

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
});

const emit = defineEmits({
  loaded: emitFunc<{ width: number; height: number }>(),
});

// 给 lazy 图片留一小段预加载提前量，避免刚进入视口时才开始请求。
const LAZY_MOUNT_ROOT_MARGIN = "50px 0px";
// 响应式图片候选档位，覆盖当前站点常见卡片宽度。
const RESPONSIVE_STEPS = [160, 220, 280, 340, 400, 460, 520, 580] as const;

const imgRef = ref<HTMLImageElement>();
const placeholderRef = ref<HTMLDivElement>();

const loadingAttr = computed<"lazy" | "eager">(() =>
  props.loading === LoadingAction.eager
    ? LoadingAction.eager
    : LoadingAction.lazy,
);

// 非 eager 图片先不挂真实 img，只在接近视口时再切换到图片节点。
const shouldRenderImage = ref(props.loading === LoadingAction.eager);
let lazyMountObserver: IntersectionObserver | undefined;

// 未显式传入 sizes 时，用组件宽度生成一个保守的默认 source-size。
const sizesAttr = computed(() => {
  if (props.sizes) {
    return props.sizes;
  }

  if (!props.width) {
    return undefined;
  }

  return `(max-width: 768px) 100vw, ${props.width}px`;
});

const decodingAttr = computed<DecodingAction>(() => {
  if (
    props.decoding === DecodingAction.auto ||
    props.decoding === DecodingAction.sync
  ) {
    return props.decoding;
  }

  return DecodingAction.async;
});

// 所有图片地址都走同一套宽度映射规则，避免 src 和 srcset 生成出不同档位。
const getUrlByWidth = (targetWidth: number) => {
  if (props.src.startsWith(assetConfig.cosDomain)) {
    return buildCosImageUrl(props.src, {
      useWebp: props.useWebp,
      width: targetWidth,
    });
  }

  if (props.src.startsWith(hlsDomain)) {
    return props.src.replace(
      /\/thumb-(\d+)-w(\d+)\.jpg$/,
      `/thumb-$1-w${Math.max(1, Math.floor(targetWidth))}.jpg`,
    );
  }

  return props.src;
};

// 构造 w 描述符候选集，让浏览器继续根据 sizes 自主做最终资源选择。
const srcSetAttr = computed(() => {
  if (!props.width) {
    return undefined;
  }

  const candidates = [...RESPONSIVE_STEPS, props.width]
    .map((w) => Math.min(props.width!, w))
    .filter((w) => w >= 100);

  const uniqueWidths = Array.from(new Set(candidates)).sort((a, b) => a - b);

  if (uniqueWidths.length <= 1) {
    return undefined;
  }

  return uniqueWidths.map((w) => `${getUrlByWidth(w)} ${w}w`).join(", ");
});

// currentSrc 只负责给浏览器一个稳定的默认首图档位；
// 真正最终选哪张图，仍由 srcset + sizes 决定。
const currentSrc = computed(() => {
  if (!props.width) {
    return props.src;
  }

  return getUrlByWidth(props.width);
});

function stopLazyMountObserver() {
  lazyMountObserver?.disconnect();
  lazyMountObserver = undefined;
}

// 一旦需要展示真实图片，就切换节点并释放占位阶段的观察器。
function mountImage() {
  if (shouldRenderImage.value) {
    return;
  }

  shouldRenderImage.value = true;
  stopLazyMountObserver();
}

// 通过占位节点观察视口接近情况，比单靠原生 lazy 更容易压住屏幕外请求。
function setupLazyMountObserver() {
  if (!import.meta.client || shouldRenderImage.value) {
    return;
  }

  if (loadingAttr.value === LoadingAction.eager) {
    mountImage();
    return;
  }

  if (!placeholderRef.value) {
    return;
  }

  if (!("IntersectionObserver" in window)) {
    mountImage();
    return;
  }

  stopLazyMountObserver();
  lazyMountObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        mountImage();
      }
    },
    {
      rootMargin: LAZY_MOUNT_ROOT_MARGIN,
    },
  );

  lazyMountObserver.observe(placeholderRef.value);
}

function onLoad() {
  if (!imgRef.value) {
    return;
  }

  // 直接复用当前 img 的自然尺寸，避免通过 new Image() 额外发起一次图片请求。
  emit("loaded", {
    width: imgRef.value.naturalWidth || imgRef.value.width,
    height: imgRef.value.naturalHeight || imgRef.value.height,
  });
}

onMounted(() => {
  if (shouldRenderImage.value && imgRef.value?.complete) {
    onLoad();
    return;
  }

  setupLazyMountObserver();
});

watch(
  () => loadingAttr.value,
  async (value) => {
    // 上层如果把图片升级为 eager，就立即挂载真实 img，不再等待视口观察。
    if (value === LoadingAction.eager) {
      mountImage();
      return;
    }

    if (!shouldRenderImage.value) {
      await nextTick();
      setupLazyMountObserver();
    }
  },
);

watch(shouldRenderImage, async (value) => {
  if (!value) {
    return;
  }

  // 占位节点切换成真实 img 后，若图片已命中缓存，需要手动补一次 loaded 事件。
  await nextTick();
  if (imgRef.value?.complete) {
    onLoad();
  }
});

onBeforeUnmount(() => {
  stopLazyMountObserver();
});
</script>

<style lang="scss">
.c-image-render {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.c-image-render--placeholder {
  pointer-events: none;
}
</style>
