<!-- 落地页封面悬停静音预览，对齐 grid-video-card。点击仍由外层打开弹窗。 -->
<template>
  <div
    class="c-catalog-card-hover"
    :class="{
      'is-hover-zooming': hovering && !ready,
      'is-hover-ready': hovering && ready,
      'has-mismatch-blur': showBlur,
      'is-portrait-card': !cardLandscape,
      'is-landscape-video': isLandscapeVideo,
    }"
    @mouseenter="onEnter"
    @mouseleave="onLeave"
  >
    <div
      v-if="showBlur && coverCss"
      class="c-catalog-card-hover__blur"
      :style="{ backgroundImage: coverCss }"
    />
    <div
      ref="playerRef"
      class="c-catalog-card-hover__el"
      :class="{ 'is-visible': hovering && ready }"
    />
  </div>
</template>

<script setup lang="ts">
import {
  canPreviewCatalogVideo,
  catalogCssImageUrl,
  isCatalogLibraryVideoId,
  splitCatalogPlaybackUrl,
} from "@kingsway/video-catalog";
import { usePlayerLoader } from "~/hooks/business/use-player-loader";
import { useProjectEnv } from "~/hooks/use-project-env";
import { PropUtils } from "~/utils/vue-utils/props-utils";

const props = defineProps({
  videoId: PropUtils.string.def(""),
  playUrl: PropUtils.string.def(""),
  cover: PropUtils.string.def(""),
  videoName: PropUtils.string.def(""),
  ratio: PropUtils.oneOf(["16:9", "9:16"] as const).def("16:9"),
  videoWidth: PropUtils.number,
  videoHeight: PropUtils.number,
});

const { loadPlayer } = usePlayerLoader();
const { getProjectEnv } = useProjectEnv();
const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);

const playerRef = ref<HTMLDivElement | null>(null);
const hovering = ref(false);
const ready = ref(false);
const measuredPortrait = ref<boolean | null>(null);
const cardLandscape = computed(() => props.ratio !== "9:16");
const isLandscapeVideo = computed(() => {
  if (measuredPortrait.value !== null) return !measuredPortrait.value;
  const width = Number(props.videoWidth) || 0;
  const height = Number(props.videoHeight) || 0;
  if (width > 0 && height > 0) return width >= height;
  return true;
});
const showBlur = computed(
  () => hovering.value && ready.value && cardLandscape.value !== isLandscapeVideo.value,
);
const coverCss = computed(() => catalogCssImageUrl(props.cover, "card", "desktop"));
let vodPlayer: {
  play?: () => void;
  pause?: () => void;
  destroy?: () => void;
} | null = null;
let initSeq = 0;
let hoverTimer = 0;
let revealToken = 0;

function canHover() {
  if (isMobile.value) return false;
  return canPreviewCatalogVideo({
    id: props.videoId,
    playUrl: props.playUrl,
  });
}

function getVideoElement(): HTMLVideoElement | null {
  return (
    (playerRef.value?.querySelector("video") as HTMLVideoElement) || null
  );
}

function revealWhenFirstFrame(token: number) {
  if (!hovering.value || token !== revealToken) return;
  syncOrientationFromVideo();
  ready.value = true;
}

function waitForPaintedFrame(videoEl: HTMLVideoElement, token: number) {
  const requestFrame = (
    videoEl as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
    }
  ).requestVideoFrameCallback;
  if (typeof requestFrame === 'function') {
    requestFrame.call(videoEl, () => revealWhenFirstFrame(token));
    return;
  }
  requestAnimationFrame(() => {
    requestAnimationFrame(() => revealWhenFirstFrame(token));
  });
}

function watchVideoReady(attempt = 0) {
  if (!hovering.value) return;
  const token = revealToken;
  const videoEl = getVideoElement();
  if (!videoEl) {
    if (attempt < 60) {
      requestAnimationFrame(() => watchVideoReady(attempt + 1));
    }
    return;
  }

  const onPlaying = () => {
    syncOrientationFromVideo();
    waitForPaintedFrame(videoEl, token);
  };
  videoEl.addEventListener("playing", onPlaying, { once: true });
  videoEl.addEventListener("loadedmetadata", syncOrientationFromVideo, { once: true });
  if (!videoEl.paused && videoEl.readyState >= 2) {
    onPlaying();
  }
}

function syncOrientationFromVideo() {
  const video = getVideoElement();
  const width = Number(video?.videoWidth) || 0;
  const height = Number(video?.videoHeight) || 0;
  if (width > 0 && height > 0) {
    measuredPortrait.value = height > width;
  }
}

function buildVideoDetail() {
  const { fileUrl, m3u8Url } = splitCatalogPlaybackUrl(props.playUrl);
  const knownWidth = Number(props.videoWidth) || 0;
  const knownHeight = Number(props.videoHeight) || 0;
  const landscape =
    knownWidth > 0 && knownHeight > 0 ? knownWidth >= knownHeight : cardLandscape.value;
  const width = knownWidth || (landscape ? 1920 : 1080);
  const height = knownHeight || (landscape ? 1080 : 1920);
  return {
    sourceVideoId: props.videoId || "catalog-hover",
    sourceVideoName: props.videoName || "",
    sourceVideoUrl: fileUrl,
    m3u8Url,
    cover: props.cover || "",
    description: "",
    summary: "",
    duration: 0,
    resolutions: [{ width, height, m3u8Url }],
    player: {
      type: "sourceVideo" as const,
      thumbnailUrl: props.cover || "",
      width,
      height,
      videoWidth: width,
      videoHeight: height,
      isAutoPlay: 1,
      isMute: 1,
    },
  };
}

async function initPlayer() {
  const seq = ++initSeq;
  if (!import.meta.client || !playerRef.value || !canHover()) return;
  try {
    const VodPlayer = await loadPlayer();
    if (seq !== initSeq || !playerRef.value || !hovering.value) return;
    try {
      vodPlayer?.destroy?.();
    } catch {
      /* 上一个悬停实例销毁失败不挡这次初始化 */
    }
    vodPlayer = null;

    const libraryId = isCatalogLibraryVideoId(props.videoId) ? props.videoId : "";
    const detail = buildVideoDetail();
    const options: Record<string, unknown> = {
      width: "100%",
      height: "100%",
      muted: true,
      loop: true,
      autoplay: true,
      controlBarTransition: "move",
      isEmbed: true,
      showPlayIcon: false,
      needFullscreenButton: false,
      needSwitchLanguageButton: false,
      apiDomain: getProjectEnv("NUXT_CLIENT_API_DOMAIN"),
      videoInfo: { showTitle: false, showDescription: false },
      subtitle: { subtitleEnabled: false },
      socialShare: { shareEnabled: false },
      whatsapp: { isOpen: false },
      superAction: { isOpen: false },
      brandingLogo: { logoType: "none" },
      email: { isOpenEmail: false },
      telephone: { isOpenPhone: false },
      widget: { isOpen: false },
      inquiryForm: { isInquiry: false },
      controlBarElem: ["currentTime"],
    };

    if (libraryId) {
      options.vid = libraryId;
    } else {
      options.vid = detail.sourceVideoId;
      options.videoDetail = detail;
      options.poster = props.cover || "";
      options.source = detail.sourceVideoUrl || detail.m3u8Url;
    }

    if (seq !== initSeq || !playerRef.value || !hovering.value) return;
    vodPlayer = new VodPlayer(playerRef.value, options);
    watchVideoReady();
    if (!hovering.value) {
      vodPlayer.pause?.();
    }
  } catch (error) {
    console.error("catalog card hover player init fail", error);
  }
}

function onEnter() {
  if (!canHover()) return;
  hovering.value = true;
  ready.value = false;
  revealToken += 1;
  window.clearTimeout(hoverTimer);
  hoverTimer = window.setTimeout(() => {
    if (!hovering.value) return;
    if (vodPlayer) {
      vodPlayer.play?.();
      watchVideoReady();
      return;
    }
    initPlayer().catch(() => undefined);
  }, 100);
}

function freezeHover() {
  window.clearTimeout(hoverTimer);
  hovering.value = false;
  ready.value = false;
  revealToken += 1;
  initSeq += 1;
  try {
    vodPlayer?.pause?.();
  } catch {
    /* 弹窗打开时只停掉悬停预览，避免销毁半初始化的 VodPlayer */
  }
}

function destroyPlayer() {
  freezeHover();
  try {
    vodPlayer?.destroy?.();
  } catch {
    /* hover 播放器销毁失败不影响弹窗 */
  }
  vodPlayer = null;
}

function onLeave() {
  freezeHover();
}

const overlayOpen = inject<Ref<boolean> | undefined>(
  "catalogOverlayOpen",
  undefined,
);
watch(
  () => overlayOpen?.value,
  (open) => {
    if (open) freezeHover();
  },
  { flush: "sync" },
);

onBeforeUnmount(() => {
  destroyPlayer();
});
</script>

<style lang="scss">
.c-catalog-card-hover {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  z-index: 10;
  pointer-events: auto;
  overflow: hidden;
  contain: strict;
}

.c-catalog-card-hover__blur {
  position: absolute;
  inset: -24px;
  z-index: 9;
  background: transparent center / cover no-repeat;
  filter: blur(28px);
  transform: scale(1.12);
  pointer-events: none;
}

.c-catalog-card-hover__el {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  z-index: 10;
  background: #000;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;

  &.is-visible {
    opacity: 1;
    visibility: visible;
    transition:
      opacity 0.3s ease,
      visibility 0.3s ease;
  }

  .vod-player-control-bar,
  .vod-player-video-info,
  .kwplayer-shopify-product-carousel {
    display: none !important;
  }
}

.c-catalog-card-hover.has-mismatch-blur .c-catalog-card-hover__el {
  background: transparent;
}

.c-catalog-card-hover.has-mismatch-blur .kplayer,
.c-catalog-card-hover.has-mismatch-blur .kplayer-container,
.c-catalog-card-hover.has-mismatch-blur .kplayer-video-wrap,
.c-catalog-card-hover.has-mismatch-blur .kwplayer-video-fullscreen {
  background: transparent !important;
}

.c-catalog-card-hover.has-mismatch-blur .kplayer-video-wrap__bg,
.c-catalog-card-hover.has-mismatch-blur .kplayer-poster {
  display: none !important;
}

.c-catalog-card-hover.has-mismatch-blur video {
  object-fit: contain !important;
  background: transparent;
}

.c-catalog-card-hover.is-hover-ready:not(.has-mismatch-blur) video {
  object-fit: cover;
}

.c-catalog-card-hover:not(.is-hover-ready) video,
.c-catalog-card-hover:not(.is-hover-ready) .kplayer-poster {
  opacity: 0 !important;
  visibility: hidden !important;
}

/* 竖卡 + 横片：wrap 收成 16:9 条带，模糊露在外面。不要写 height:100% */
.c-catalog-card-hover.is-portrait-card.is-landscape-video.has-mismatch-blur .kplayer-video-wrap {
  position: absolute;
  left: 0;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
  top: 50%;
  transform: translateY(-50%);
  background: transparent !important;
}

/* 横卡 + 竖片：wrap 收成 9:16 条带，水平居中 */
.c-catalog-card-hover:not(.is-portrait-card):not(.is-landscape-video).has-mismatch-blur .kplayer-video-wrap {
  position: absolute;
  top: 0;
  height: 100%;
  width: auto;
  aspect-ratio: 9 / 16;
  left: 50%;
  transform: translateX(-50%);
  background: transparent !important;
}
</style>
