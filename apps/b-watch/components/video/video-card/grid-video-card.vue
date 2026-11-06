<template>
  <!-- 预览模式：使用普通 div，点击触发预览事件 -->
  <div
    v-if="enablePreview"
    ref="videoCardRef"
    class="c-grid-video-card-wrap"
    :class="$attrs.class"
    @click="handleCardClick"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
  >
    <div class="c-grid-video-card">
      <div class="c-grid-video-card__cover" :style="coverStyle">
        <div
          class="c-grid-video-card__cover__content"
          :class="{
            'c-grid-video-card__cover__content--zooming':
              isHovering && canHoverSilentPlay && !isVideoReady,
          }"
        >
          <image-cover
            :src="videoCover"
            :alt="videoTitle"
            :width="650"
            :sizes="resolvedImageSizes"
            :ratio="ratio"
            bg-color="#f8f8f9"
            :need-image-bg="needImageBg"
            :loading="coverLoading"
            :fetch-priority="coverFetchPriority"
          />
        </div>

        <!-- 加载中覆盖层 -->
        <!-- <div
          v-if="isHovering && isPlayerLoading"
          class="c-grid-video-card__loading"
        >
          <img :src="loadingImg" alt="loading" />
        </div> -->

        <!-- 播放器容器（始终存在，通过CSS控制显示） -->
        <div
          ref="playerContainerRef"
          class="c-grid-video-card__player"
          :class="{
            'c-grid-video-card__player--visible':
              isHovering && canHoverSilentPlay && isVideoReady,
          }"
        ></div>

        <!-- 右上角播放按钮（仅展示，不影响原有交互） -->
        <div
          v-if="needShowPlayButton && !isVideoReady"
          class="c-grid-video-card__play-btn"
        >
          <img :src="playImg" alt="play" />
        </div>

        <div class="c-grid-video-card__duration">
          <span>{{ videoDuration }}</span>
        </div>
      </div>

      <div v-if="needShowTitle" class="c-grid-video-card__bottom">
        <div class="c-grid-video-card__title g-multi-truncate">
          {{ videoTitle }}
        </div>
      </div>
    </div>
  </div>

  <!-- 默认模式：使用 url-nuxt-link 进行页面跳转 -->
  <url-nuxt-link
    v-else
    ref="nuxtLinkRef"
    class="c-grid-video-card-wrap"
    :class="$attrs.class"
    :target="linkTarget"
    :to="routeTo"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
  >
    <div ref="videoCardRef" class="c-grid-video-card">
      <div class="c-grid-video-card__cover" :style="coverStyle">
        <div
          class="c-grid-video-card__cover__content"
          :class="{
            'c-grid-video-card__cover__content--zooming':
              isHovering && canHoverSilentPlay && !isVideoReady,
          }"
        >
          <image-cover
            :src="videoCover"
            :alt="videoTitle"
            :width="650"
            :sizes="resolvedImageSizes"
            :ratio="ratio"
            bg-color="#f8f8f9"
            :need-image-bg="needImageBg"
            :loading="coverLoading"
            :fetch-priority="coverFetchPriority"
          />
        </div>

        <!-- 加载中覆盖层 -->
        <!-- <div
          v-if="isHovering && isPlayerLoading"
          class="c-grid-video-card__loading"
        >
          <img :src="loadingImg" alt="loading" />
        </div> -->

        <!-- 播放器容器（始终存在，通过CSS控制显示） -->
        <div
          ref="playerContainerRef"
          class="c-grid-video-card__player"
          :class="{
            'c-grid-video-card__player--visible':
              isHovering && canHoverSilentPlay && isVideoReady,
          }"
        ></div>

        <!-- 右上角播放按钮（仅展示，不影响原有交互） -->
        <div
          v-if="needShowPlayButton && !isVideoReady"
          class="c-grid-video-card__play-btn"
        >
          <img :src="playImg" alt="play" />
        </div>

        <div class="c-grid-video-card__duration">
          <span>{{ videoDuration }}</span>
        </div>
      </div>

      <div v-if="needShowTitle" class="c-grid-video-card__bottom">
        <div class="c-grid-video-card__title g-multi-truncate">
          {{ videoTitle }}
        </div>
      </div>
    </div>
  </url-nuxt-link>
</template>

<script setup lang="ts">
import type { CSSProperties } from "vue";
import { useVideoCard, videoCardProps, videoCardEmits } from "./use-video-card";
import { getImageSizesPreset } from "~/components/common/image/sizes-presets";
import {
  getFetchPriorityByPriority,
  getLoadingActionByPriority,
  ImagePriority,
} from "~/components/common/image/types";
import ImageCover from "~/components/common/image-cover/index.vue";
import type { VideoBasicInfo } from "~/interface/video";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import { usePlayerLoader } from "~/hooks/business/use-player-loader";
import playImg from "~/assets/images/play/play.png";

const props = defineProps({
  ...videoCardProps(),
  /** 当前视频下标 */
  index: PropUtils.number.def(0),
  /** 是否启用预览模式，true=触发预览事件，false=跳转页面 */
  enablePreview: PropUtils.bool.def(false),
  /** 是否需要播放按钮 */
  needShowPlayButton: PropUtils.bool.def(true),
  /** 是否鼠标悬停无声播放（鼠标悬停替换为播放器无声播放） */
  needHoverSilentPlay: PropUtils.bool.def(true),
});

const emit = defineEmits({
  ...videoCardEmits(),
  preview: (data: { videoInfo: VideoBasicInfo; index: number }) => data,
});

const {
  nuxtLinkRef,
  videoCardRef,
  videoTitle,
  videoCover,
  videoDuration,
  linkTarget,
  routeTo,
} = useVideoCard({ props, emit });

const playerContainerRef = ref<HTMLDivElement>();
const isHovering = ref(false);
const isPlayerLoading = ref(false);
const isVideoReady = ref(false);
let vodPlayer: any = null;
let removeVideoReadyListeners: (() => void) | null = null;

const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);

const { loadPlayer } = usePlayerLoader();

const canHoverSilentPlay = computed(
  () => props.needHoverSilentPlay && !isMobile.value,
);

function getVideoElement(): HTMLVideoElement | null {
  return (
    (playerContainerRef.value?.querySelector("video") as HTMLVideoElement) ||
    null
  );
}

function cleanupVideoReadyListeners() {
  removeVideoReadyListeners?.();
  removeVideoReadyListeners = null;
}

function setupVideoReadyWatcher() {
  cleanupVideoReadyListeners();
  isVideoReady.value = false;

  const videoEl = getVideoElement();
  if (!videoEl) {
    return;
  }

  const markReady = () => {
    if (!isHovering.value) {
      return;
    }
    isVideoReady.value = true;
    // ready 后确保继续播放（某些浏览器/场景自动播放会被延后）
    resumePlayer();
  };

  // readyState >= 3: HAVE_FUTURE_DATA，可直接播放
  if (videoEl.readyState >= 3) {
    markReady();
    return;
  }

  const onCanPlay = () => markReady();
  const onCanPlayThrough = () => markReady();

  videoEl.addEventListener("canplay", onCanPlay, { once: true });
  videoEl.addEventListener("canplaythrough", onCanPlayThrough, { once: true });

  removeVideoReadyListeners = () => {
    videoEl.removeEventListener("canplay", onCanPlay);
    videoEl.removeEventListener("canplaythrough", onCanPlayThrough);
  };
}

// 处理卡片点击事件
function handleCardClick() {
  // 触发预览事件，传递视频信息和索引
  emit("preview", {
    videoInfo: props.videoInfo,
    index: props.index || 0,
  });
}

// 处理鼠标进入事件
function handleMouseEnter() {
  if (!canHoverSilentPlay.value || !props.videoInfo?.videoId) {
    return;
  }

  isHovering.value = true;
  isVideoReady.value = false;

  if (isPlayerLoading.value) {
    return;
  }

  // 延迟初始化播放器，避免频繁触发
  setTimeout(async () => {
    if (isHovering.value) {
      if (vodPlayer) {
        // 如果播放器已存在，直接播放
        resumePlayer();
        setupVideoReadyWatcher();
      } else {
        // 否则初始化新播放器
        await initPlayer();
      }
    }
  }, 100);
}

// 处理鼠标离开事件
function handleMouseLeave() {
  isHovering.value = false;
  isVideoReady.value = false;
  cleanupVideoReadyListeners();

  if (vodPlayer) {
    pausePlayer(); // 暂停播放但不销毁播放器
  }
}

// 恢复播放
function resumePlayer() {
  if (!vodPlayer) {
    return;
  }

  if (vodPlayer.play && typeof vodPlayer.play === "function") {
    vodPlayer.play();
  }
}

// 暂停播放
function pausePlayer() {
  if (!vodPlayer) {
    return;
  }

  if (vodPlayer.pause && typeof vodPlayer.pause === "function") {
    vodPlayer.pause();
  }
}

// 初始化播放器
async function initPlayer() {
  if (!playerContainerRef.value || !props.videoInfo?.videoId) {
    return;
  }

  try {
    isPlayerLoading.value = true;
    cleanupVideoReadyListeners();
    isVideoReady.value = false;

    const VodPlayer = await loadPlayer();

    // 是否是竖直方向
    const isVertical = isMobile.value || props.ratio === "9:16";

    const options: Record<string, unknown> = {
      vid: props.videoInfo.videoId,
      width: "100%",
      height: "100%",
      muted: true, // 静音播放
      loop: true,
      autoplay: true,
      controlBarTransition: isVertical ? "fade" : "move",
      forceMobile: isVertical,
      subtitle: {
        subtitleEnabled: false,
      },
      socialShare: {
        shareEnabled: false,
      },
      whatsapp: {
        isOpen: false,
      },
      superAction: {
        isOpen: false,
      },
      brandingLogo: {
        logoType: "none",
      },
      email: {
        isOpenEmail: false,
      },
      telephone: {
        isOpenPhone: false,
      },
      widget: {
        isOpen: false,
      },
      inquiryForm: {
        isInquiry: false,
      },
      isEmbed: true,
      controlBarElem: ["currentTime"],
      showPlayIcon: true,
      needFullscreenButton: false,
      needSwitchLanguageButton: false,
      videoInfo: {
        showTitle: false,
        showDescription: false,
      },
    };

    vodPlayer = new VodPlayer(playerContainerRef.value, options);
    isPlayerLoading.value = false;
    setupVideoReadyWatcher();
    if (vodPlayer && !isHovering.value) {
      pausePlayer();
    }
  } catch (error) {
    console.error("初始化播放器失败:", error);
  }
}

// 销毁播放器
function destroyPlayer() {
  if (vodPlayer) {
    try {
      // 先暂停播放
      if (vodPlayer.pause) {
        vodPlayer.pause();
      }

      // 安全销毁播放器
      if (vodPlayer.destroy) {
        vodPlayer.destroy();
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.warn("播放器销毁时出现警告:", error);
    } finally {
      vodPlayer = null;
      isPlayerLoading.value = false;
      isVideoReady.value = false;
      cleanupVideoReadyListeners();
    }
  }
}

// 组件卸载前清理播放器
onBeforeUnmount(() => {
  destroyPlayer(); // 组件销毁时真正销毁播放器
});

const coverStyle = computed(() => {
  const styles: CSSProperties = {};

  if (props.ratio === "9:16") {
    styles.aspectRatio = "9 / 16";
  }

  return styles;
});

const coverLoading = computed(() =>
  getLoadingActionByPriority(
    props.isLcpImage ? ImagePriority.critical : props.imagePriority,
  ),
);
const coverFetchPriority = computed(() =>
  getFetchPriorityByPriority(
    props.isLcpImage ? ImagePriority.critical : props.imagePriority,
  ),
);
const needImageBg = computed(
  () => props.enablePreview || props.ratio === "9:16",
);
const resolvedImageSizes = computed(() => {
  if (props.imageSizes) {
    return props.imageSizes;
  }

  const scene = props.enablePreview ? "single" : "muti";
  return getImageSizesPreset(scene, props.ratio);
});
</script>

<style lang="scss" scoped>
.c-grid-video-card-wrap {
  text-decoration: none;
  display: block;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 9px 0 36px rgb(178 176 189 / 12%);
}

.c-grid-video-card {
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
  box-sizing: border-box;
}

.c-grid-video-card-wrap:hover {
  box-shadow:
    0 -4px 15px rgb(0 0 0 / 15%),
    0 8px 30px rgb(0 0 0 / 15%),
    -5px 0 20px rgb(0 0 0 / 15%),
    5px 0 20px rgb(0 0 0 / 15%);
  transform: translateY(-2px);
  z-index: 10;
  /* 同时提高卡片层级 */
}

.c-grid-video-card__cover {
  aspect-ratio: 16 / 9;
  overflow: hidden;
  position: relative;

  .c-grid-video-card__cover__content {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    transition: transform 0.5s cubic-bezier(0.4, 0, 1, 1);
    transform-origin: center center;

    &.c-grid-video-card__cover__content--zooming {
      transform: scale(1.1);
    }
  }
}

.c-grid-video-card__duration {
  height: 22px;
  line-height: 22px;
  background: rgb(0 0 0 / 60%);
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 0 4px;
  font-size: 14px;
  color: #fff;
  border-radius: 2px;
  font-family: --app-font-family;
}

.c-grid-video-card__play-btn {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgb(0 0 0 / 45%);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 30;
  pointer-events: none;

  img {
    width: 18px;
    height: 18px;
  }
}

.c-grid-video-card__bottom {
  height: 77px;
  padding: 12px 12px 0;
  box-sizing: border-box;
}

.c-grid-video-card__title {
  font-size: 15px;
  line-height: 1.5em;
  font-weight: bold;
  overflow: hidden;
  color: var(--primary-text-color);
}

.g-layout--middle {
  .c-grid-video-card__title {
    font-size: 14px;
    line-height: 20px;
  }

  .c-grid-video-card__bottom {
    height: 65px;
  }
}

.g-layout--mini {
  .c-grid-video-card {
    box-shadow: 5px 0 20px 0 rgb(178 176 189 / 12%);
  }

  .c-grid-video-card__duration {
    height: 18px;
    line-height: 18px;
    font-size: 12px;
    padding: 0 2px;
    right: 4px;
    bottom: 4px;
    font-family: --app-font-family;
  }

  .c-grid-video-card__bottom {
    padding: 8px;
    height: initial;
  }

  .c-grid-video-card__title {
    font-weight: initial;
    font-size: 12px;
    line-height: 18px;
  }
}

// 播放器容器
.c-grid-video-card__player {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 10;
  background: #000;
  opacity: 0;
  visibility: hidden;
  transition:
    opacity 0.3s ease,
    visibility 0.3s ease;

  // 隐藏播放器控制栏
  :deep(.vod-player-control-bar) {
    display: none !important;
  }

  // 隐藏播放器标题和描述
  :deep(.vod-player-video-info) {
    display: none !important;
  }

  // 播放器容器可见状态
  &.c-grid-video-card__player--visible {
    opacity: 1;
    visibility: visible;
  }
}

// 加载中覆盖层
.c-grid-video-card__loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(0 0 0 / 20%);
  z-index: 20;

  img {
    width: 36px;
    height: 36px;
    animation: c-grid-video-card-spin 1s linear infinite;
  }
}

:deep(.kwplayer-shopify-product-carousel) {
  display: none !important;
}

@keyframes c-grid-video-card-spin {
  0% {
    transform: rotate(0deg);
  }

  100% {
    transform: rotate(360deg);
  }
}
</style>
