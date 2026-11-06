<!-- 刷屏内嵌 VodPlayer：封面和播放按钮交给播放器；这里只负责建实例、预加载、按解锁状态播/停 -->
<template>
  <div
    ref="rootRef"
    class="c-catalog-swipe-player"
    :class="{
      'is-mobile': useMobilePlayer,
      'is-portrait': isPortraitVideo,
      'is-landscape': isLandscapeVideo,
      'has-mismatch-blur': showBlur,
    }"
  >
    <div
      ref="playerRef"
      class="c-catalog-swipe-player__el"
    />
  </div>
</template>

<script setup lang="ts">
import {
  canPreviewCatalogVideo,
  catalogDisplayImageUrl,
  catalogPlainText,
  contactsToPlayerPlugins,
  inferCatalogCoverUrl,
  isCatalogLibraryVideoId,
  splitCatalogPlaybackUrl,
  type ContactSettings,
} from "@kingsway/video-catalog";
import { overlayInquiryOnVideoForm } from "~/components/catalog/contacts-to-player";
import { usePlayerLoader } from "~/hooks/business/use-player-loader";
import { useProjectEnv } from "~/hooks/use-project-env";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import {
  markSwipeAudioUnlocked,
  swipeAudioUnlocked,
} from "~/components/catalog/swipe-audio";

const props = defineProps({
  videoId: PropUtils.string.def(""),
  playUrl: PropUtils.string.def(""),
  cover: PropUtils.string.def(""),
  videoName: PropUtils.string.def(""),
  title: PropUtils.string.def(""),
  description: PropUtils.string.def(""),
  videoWidth: PropUtils.number,
  videoHeight: PropUtils.number,
  videoRatio: PropUtils.oneOf(["16:9", "9:16"] as const),
  forceMobile: PropUtils.bool.def(false),
  active: PropUtils.bool.def(true),
  contacts: PropUtils.object<ContactSettings>(),
});

const { loadPlayer } = usePlayerLoader();
const { getProjectEnv } = useProjectEnv();
const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);
const rootRef = ref<HTMLDivElement | null>(null);
const playerRef = ref<HTMLDivElement | null>(null);
const containerLandscape = ref<boolean | null>(null);
const resolvedCover = ref(inferCatalogCoverUrl(props.cover) || "");
const measuredPortrait = ref<boolean | null>(null);
const useMobilePlayer = computed(() => !!props.forceMobile || !!isMobile.value);
const coverDevice = computed(() => (useMobilePlayer.value ? "mobile" : "desktop"));
const rasterCover = computed(
  () => inferCatalogCoverUrl(resolvedCover.value || props.cover) || "",
);
const coverSrc = computed(() =>
  catalogDisplayImageUrl(rasterCover.value, "stage", coverDevice.value),
);

let vodPlayer: {
  destroy?: () => void;
  play?: () => void;
  pause?: () => void;
  muted?: boolean;
  setHlsForwardBuffer?: (target: "startup" | "playing") => void;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  inquiryFormConfig?: unknown;
  whatsAppConfig?: unknown;
  socialShareConfig?: unknown;
  getVidConfig?: () => {
    player?: {
      thumbnailUrl?: string;
      forms?: Array<{
        formId?: number;
        formFields?: Array<{
          fieldId?: number;
          fieldName?: string;
          fieldType?: string;
          isOpen?: boolean;
          isRequire?: boolean;
          isUpdatable?: boolean;
          options?: string[];
        }>;
      }>;
    };
  };
  store?: {
    controlBarShow?: { set: (show: boolean) => void };
  };
} | null = null;
let initSeq = 0;
let hideControlTimer = 0;
let startedKey = "";
let initing = false;

function playerKey() {
  return [
    props.videoId,
    props.playUrl,
    props.cover,
    useMobilePlayer.value,
    props.videoWidth,
    props.videoHeight,
    props.videoRatio,
  ].join("|");
}

const isPortraitVideo = computed(() => {
  if (measuredPortrait.value !== null) return measuredPortrait.value;
  const width = Number(props.videoWidth) || 0;
  const height = Number(props.videoHeight) || 0;
  if (width > 0 && height > 0) return height > width;
  return props.videoRatio === "9:16";
});
const isLandscapeVideo = computed(() => !isPortraitVideo.value);
const stageLandscape = computed(
  () => containerLandscape.value ?? !useMobilePlayer.value,
);
const showBlur = computed(
  () => stageLandscape.value !== isLandscapeVideo.value,
);

const captionTitle = computed(
  () => catalogPlainText(props.title) || props.videoName || "",
);
const captionDescription = computed(() => catalogPlainText(props.description));

function videoInfoOptions() {
  return {
    showTitle: true,
    showDescription: false,
    showBrandLogo: false,
    showCta: false,
    showMore: false,
    title: captionTitle.value,
    description: "",
  };
}

function applyCaption() {
  if (!vodPlayer) return;
  try {
    (vodPlayer as { videoInfoConfig?: unknown }).videoInfoConfig = videoInfoOptions();
  } catch {
    /* 旧播放器没有 videoInfoConfig */
  }
}

function buildVideoDetail() {
  const { fileUrl, m3u8Url } = splitCatalogPlaybackUrl(props.playUrl);
  const knownWidth = Number(props.videoWidth) || 0;
  const knownHeight = Number(props.videoHeight) || 0;
  const landscape = knownWidth > 0 && knownHeight > 0 ? knownWidth >= knownHeight : !props.forceMobile;
  const width = knownWidth || (landscape ? 1920 : 1080);
  const height = knownHeight || (landscape ? 1080 : 1920);
  return {
    sourceVideoId: props.videoId || "catalog-swipe",
    sourceVideoName: captionTitle.value,
    sourceVideoUrl: fileUrl,
    m3u8Url,
    cover: coverSrc.value || props.cover || "",
    description: captionDescription.value,
    summary: "",
    duration: 0,
    resolutions: [{ width, height, m3u8Url }],
    player: {
      type: "sourceVideo" as const,
      thumbnailUrl: coverSrc.value || props.cover || "",
      width,
      height,
      videoWidth: width,
      videoHeight: height,
      isAutoPlay: 0,
      isMute: 0,
    },
  };
}

function pluginOptions() {
  const plugins = contactsToPlayerPlugins(props.contacts);
  const videoForm = vodPlayer?.getVidConfig?.()?.player?.forms?.[0];
  const inquiryEnabled = !!props.contacts?.inquiryForm?.enabled;
  return {
    inquiryForm: inquiryEnabled
      ? overlayInquiryOnVideoForm(plugins.inquiryForm, videoForm)
      : undefined,
    whatsapp: plugins.whatsapp,
    socialShare: plugins.socialShare,
  };
}

function applyPlugins() {
  if (!vodPlayer) return;
  try {
    const plugins = pluginOptions();
    if (plugins.inquiryForm) {
      vodPlayer.inquiryFormConfig = plugins.inquiryForm;
    }
    vodPlayer.whatsAppConfig = plugins.whatsapp;
    vodPlayer.socialShareConfig = plugins.socialShare;
  } catch (error) {
    console.error("catalog swipe player plugin sync fail", error);
  }
}

function markAudioUnlocked() {
  if (!props.active) return;
  markSwipeAudioUnlocked();
  setMuted(false);
}

function setMuted(mute: boolean) {
  try {
    if (vodPlayer) vodPlayer.muted = mute;
  } catch {
    /* 旧播放器没有 muted 字段 */
  }
  const video = playerRef.value?.querySelector("video");
  if (video) video.muted = mute;
}

function syncLayoutAttr() {
  const root =
    playerRef.value?.querySelector<HTMLElement>(".kplayer") || playerRef.value;
  if (!root) return;
  root.setAttribute(
    "data-layout",
    isPortraitVideo.value ? "vertical" : "horizontal",
  );
}

function syncOrientationFromVideo() {
  const video = playerRef.value?.querySelector("video");
  const width = Number(video?.videoWidth) || 0;
  const height = Number(video?.videoHeight) || 0;
  if (width > 0 && height > 0) {
    measuredPortrait.value = height > width;
  }
  syncLayoutAttr();
}

function syncCoverFromPlayer() {
  const thumb = inferCatalogCoverUrl(vodPlayer?.getVidConfig?.()?.player?.thumbnailUrl);
  if (thumb && !rasterCover.value) {
    resolvedCover.value = thumb;
  }
}

function hideControlBar() {
  vodPlayer?.store?.controlBarShow?.set(false);
  playerRef.value
    ?.querySelector<HTMLElement>(".kplayer")
    ?.setAttribute("data-ctrl-hidden", "true");
}

function scheduleInitialControlHide() {
  window.clearTimeout(hideControlTimer);
  hideControlTimer = window.setTimeout(() => {
    hideControlBar();
  }, 3000);
}

function armNeighborPreload() {
  const video = playerRef.value?.querySelector("video");
  if (video) video.preload = "auto";
}

function syncHlsBuffer() {
  if (!vodPlayer?.setHlsForwardBuffer) return;
  if (props.active && swipeAudioUnlocked) {
    vodPlayer.setHlsForwardBuffer("playing");
    return;
  }
  vodPlayer.setHlsForwardBuffer("startup");
}

/** 邻屏静音暂停。当前屏一律开声，点过播放才自动播，没点过只等点击 */
function syncPlayback() {
  if (!vodPlayer) return;
  if (!props.active) {
    setMuted(true);
    vodPlayer.pause?.();
    syncHlsBuffer();
    return;
  }
  setMuted(false);
  syncHlsBuffer();
  if (!swipeAudioUnlocked) return;
  vodPlayer.play?.();
  scheduleInitialControlHide();
}

async function initPlayer() {
  if (!import.meta.client) return;
  const key = playerKey();
  if ((vodPlayer || initing) && startedKey === key) {
    if (vodPlayer) syncPlayback();
    return;
  }
  const seq = ++initSeq;
  startedKey = key;
  initing = true;
  window.clearTimeout(hideControlTimer);
  try {
    await nextTick();
    if (seq !== initSeq || !playerRef.value) return;

    const libraryId = isCatalogLibraryVideoId(props.videoId) ? props.videoId : "";
    if (!libraryId && !canPreviewCatalogVideo({ id: props.videoId, playUrl: props.playUrl })) {
      vodPlayer?.destroy?.();
      vodPlayer = null;
      return;
    }

    const VodPlayer = await loadPlayer();
    if (seq !== initSeq || !playerRef.value) return;
    vodPlayer?.destroy?.();
    vodPlayer = null;

    const detail = buildVideoDetail();
    const plugins = pluginOptions();
    const options: Record<string, unknown> = {
      width: "100%",
      height: "100%",
      muted: false,
      loop: true,
      autoplay: false,
      apiDomain: getProjectEnv("NUXT_CLIENT_API_DOMAIN"),
      videoInfo: videoInfoOptions(),
      whatsapp: plugins.whatsapp,
      socialShare: plugins.socialShare,
    };
    if (useMobilePlayer.value) {
      options.forceMobile = true;
      options.fullscreenBtn = true;
      options.needFullscreenButton = true;
      options.controlBarElem = ["play", "progress", "currentTime"];
      options.controlBarVisibility = "hover";
      options.controlBarTransition = "fade";
      options.getFullscreenElement = () =>
        document.querySelector(".c-catalog-public-renderer__swipe-frame") ||
        playerRef.value?.parentElement;
    }
    if (plugins.inquiryForm) {
      options.inquiryForm = plugins.inquiryForm;
    }

    if (libraryId) {
      options.vid = libraryId;
    } else {
      options.vid = detail.sourceVideoId;
      options.videoDetail = detail;
      options.source = detail.sourceVideoUrl || detail.m3u8Url;
    }

    vodPlayer = new VodPlayer(playerRef.value, options, () => {
      applyPlugins();
      applyCaption();
      syncCoverFromPlayer();
      syncOrientationFromVideo();
      armNeighborPreload();
      syncPlayback();
    });
    vodPlayer.on?.("play", markAudioUnlocked);
    vodPlayer.on?.("playing", () => {
      markAudioUnlocked();
      if (props.active) scheduleInitialControlHide();
    });
    vodPlayer.on?.("loadedmetadata", syncOrientationFromVideo);
    applyPlugins();
    applyCaption();
    syncCoverFromPlayer();
    syncOrientationFromVideo();
    armNeighborPreload();
    syncPlayback();
  } catch (error) {
    console.error("catalog swipe player init fail", error);
  } finally {
    if (seq === initSeq) initing = false;
  }
}

watch(
  () =>
    [
      props.videoId,
      props.playUrl,
      props.cover,
      props.forceMobile,
      useMobilePlayer.value,
      props.videoWidth,
      props.videoHeight,
      props.videoRatio,
    ] as const,
  () => {
    resolvedCover.value = inferCatalogCoverUrl(props.cover) || "";
    measuredPortrait.value = null;
    initPlayer().catch(() => undefined);
  },
);

watch(
  () => [captionTitle.value, captionDescription.value] as const,
  () => applyCaption(),
);

watch(
  () => props.contacts,
  () => applyPlugins(),
  { deep: true },
);

watch(
  () => props.active,
  () => {
    if (!vodPlayer) {
      initPlayer().catch(() => undefined);
      return;
    }
    syncPlayback();
  },
);

function measureContainer() {
  const el = rootRef.value;
  if (!el) return;
  const width = el.clientWidth;
  const height = el.clientHeight;
  if (width <= 0 || height <= 0) return;
  containerLandscape.value = width > height;
}

if (import.meta.client) {
  loadPlayer().catch(() => undefined);
}

onMounted(() => {
  measureContainer();
  if (rootRef.value && typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(() => measureContainer());
    observer.observe(rootRef.value);
    onBeforeUnmount(() => observer.disconnect());
  }
  initPlayer().catch(() => undefined);
});

onBeforeUnmount(() => {
  initSeq += 1;
  initing = false;
  startedKey = "";
  window.clearTimeout(hideControlTimer);
  vodPlayer?.destroy?.();
  vodPlayer = null;
});
</script>

<style lang="scss">
.c-catalog-swipe-player {
  position: absolute;
  inset: 0;
  z-index: 3;
  background: transparent;
  touch-action: none;
}

.c-catalog-swipe-player__el {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.c-catalog-swipe-player :deep(.kplayer),
.c-catalog-swipe-player :deep(.kplayer-container),
.c-catalog-swipe-player :deep(.kplayer-video-wrap),
.c-catalog-swipe-player :deep(.kwplayer-video-fullscreen) {
  width: 100% !important;
  height: 100% !important;
  max-width: none !important;
  max-height: none !important;
  background: transparent !important;
}

.c-catalog-swipe-player :deep(.kplayer-video-wrap__bg) {
  display: none !important;
}

.c-catalog-swipe-player :deep(.kplayer-video-wrap),
.c-catalog-swipe-player :deep(.kplayer-container) {
  overflow: hidden;
}

.c-catalog-swipe-player :deep(video),
.c-catalog-swipe-player :deep(.kplayer),
.c-catalog-swipe-player :deep(.kwplayer-control) {
  touch-action: none;
}

.c-catalog-swipe-player :deep(video) {
  display: block;
  background: transparent;
}

.c-catalog-swipe-player.is-mobile.is-portrait :deep(video),
.c-catalog-swipe-player.is-mobile :deep(.kplayer--mobile[data-layout="vertical"] video) {
  object-fit: cover !important;
}

.c-catalog-swipe-player.is-mobile.is-portrait :deep(.kplayer-poster),
.c-catalog-swipe-player.is-mobile :deep(.kplayer--mobile[data-layout="vertical"] .kplayer-poster) {
  width: 100%;
  height: 100%;
  object-fit: cover !important;
  background-size: cover !important;
}
</style>
