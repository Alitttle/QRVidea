import { useLangSwitchInject } from "~/components/common/lang-switch/use-lang-switch";
import { buildCosImageUrl } from "~/components/common/image/url-utils";
import { usePlayerLoader } from "~/hooks/business/use-player-loader";
import {
  emitter,
  EmitterEvents,
  useEmitterListener,
} from "~/hooks/use-event-emitter";
import { useProjectEnv } from "~/hooks/use-project-env";
import type { SubtitleItem } from "~/interface/player";
import type { VideoDetail } from "~/interface/video";
import {
  isDocumentFullscreen,
  isLandscapeVideo,
  resetMobileWatchPlayerSize,
} from "~/utils/fit-mobile-watch-player";
import { emitFunc, type VueEmit } from "~/utils/vue-utils/emit-utils";
import { PropUtils, type VueProps } from "~/utils/vue-utils/props-utils";
import type { MobileSwiperItem } from "~/views/video-page/hooks/use-mobile-swiper";
import { useVideoPageRouter } from "~/views/video-page/hooks/use-video-page-router";

export const mobilePlayerItemProps = () => ({
  videoId: PropUtils.string,
  /** 是否激活 */
  isActive: PropUtils.bool,
  /** 当前激活的索引 */
  activeIndex: PropUtils.number,
  /** 当前滑块的索引 */
  sliderIndex: PropUtils.number,
  /** 视频详情 */
  itemData: PropUtils.object<MobileSwiperItem>(),
});

export const mobilePlayerItemEmit = () => ({
  "click-description": emitFunc<void>(),
});

export const useMobilePlayerItem = (options: {
  props: VueProps<typeof mobilePlayerItemProps>;
  emit: VueEmit<typeof mobilePlayerItemEmit>;
}) => {
  const { props, emit } = options;

  const languageStore = useLanguageStore();
  const playerStore = usePlayerStore();

  const videoStore = useVideoStore();
  const { videoDetail } = storeToRefs(videoStore);

  const containerRef = ref<HTMLDivElement>();
  const playBtnRef = ref<HTMLButtonElement>();

  /**
   * 封面图地址，使用与播放器一致的 webp 转换，保证 SSR 直出的封面与播放器自身
   * 渲染的 .kplayer-poster 命中同一份缓存资源，实现无闪烁衔接。
   */
  const posterUrl = computed(() => {
    const url =
      props.itemData?.thumbnailUrl ||
      props.itemData?.videoDetail?.player?.thumbnailUrl ||
      "";
    // quality 80：把封面体积约减半（实测 134KB -> 66KB），加快 LCP；
    // 须与 views/video-page/index.vue 的 preload 保持一致，确保命中同一份缓存。
    return buildCosImageUrl(url, { quality: 80 });
  });

  const posterTitle = computed(
    () =>
      props.itemData?.title ||
      props.itemData?.videoDetail?.sourceVideoName ||
      "",
  );

  const watermark = computed(
    () =>
      props.itemData?.videoDetail?.player?.watermark ||
      videoDetail.value?.player?.watermark ||
      null,
  );

  const isLandscape = computed(() =>
    isLandscapeVideo(getCurrentVideoDetail() || props.itemData?.videoDetail),
  );

  /** 用户点击播放前，由封面+播放按钮占位并承担 LCP */
  const posterVisible = ref(true);
  const posterCovering = computed(
    () => posterVisible.value && Boolean(posterUrl.value),
  );

  /** 点击播放后、播放器初始化完成前的 loading 态，避免点击无反馈 */
  const playLoading = ref(false);

  let vodPlayer: any | undefined;

  let initPromise: Promise<any> | undefined;

  let fitBound = false;
  let videoFitBound = false;
  let unbindFitOnViewportChange: (() => void) | undefined;
  let onFitViewport: (() => void) | undefined;

  const { getProjectEnv } = useProjectEnv();

  function getClientApiDomain() {
    return getProjectEnv("NUXT_CLIENT_API_DOMAIN");
  }

  const { lang } = useVideoPageRouter();

  const langSwitchInject = useLangSwitchInject();

  const { loadPlayer } = usePlayerLoader();

  function markStartup(name: string) {
    if (new URLSearchParams(window.location.search).get("startupDiagnostics") === "1") {
      performance.mark(`qrveo:watch-${name}`);
    }
  }

  function isPasswordProtectedVideo(detail?: VideoDetail | null) {
    return !!(detail?.passwordRequired || detail?.player?.passwordRequired);
  }

  function hasPasswordVerifiedLocally(videoId?: string) {
    if (!import.meta.client || !videoId) {
      return false;
    }
    return (
      window.localStorage.getItem(`password_success_${videoId}`) === "true"
    );
  }

  function needsPasswordInput() {
    return (
      isPasswordProtectedVideo(getCurrentVideoDetail()) &&
      !hasPasswordVerifiedLocally(props.videoId)
    );
  }

  function getCurrentVideoDetail() {
    return props.itemData?.videoDetail || videoDetail.value;
  }

  function waitForPasswordPanel(containerElem: HTMLElement) {
    return new Promise<void>((resolve) => {
      const startedAt = Date.now();
      const timer = window.setInterval(() => {
        if (containerElem.querySelector(".kwplayer-password-panel")) {
          window.clearInterval(timer);
          resolve();
          return;
        }
        if (Date.now() - startedAt > 3000) {
          window.clearInterval(timer);
          resolve();
        }
      }, 50);
    });
  }

  function initPlayer() {
    if (!containerRef.value || !props.videoId) {
      return;
    }
    const containerElem = containerRef.value;

    if (!initPromise && !vodPlayer) {
      initPromise = new Promise<any>((resolve) => {
        (async () => {
          const VodPlayer = await loadPlayer();
          if (props.isActive && props.videoId) markStartup("player-loaded");

          const options: Record<string, unknown> = {
            vid: props.videoId,
            videoDetail: props.itemData?.videoDetail,
            poster: posterUrl.value,
            width: "100%",
            height: "100%",
            apiDomain: getClientApiDomain(),
            disableDataReport: true,
            muted: false,
            loop: true,
            autoplay: false,
            fullscreenBtn: true,
            controlBarElem: [
              "play",
              "progress",
              "currentTime",
              "volume",
              "fullscreen",
            ],
            controlBarVisibility: "hover",
            controlBarTransition: "fade",
            videoInfo: {
              showTitle: true,
              showDescription: true,
              showBrandLogo: false,
              brandLogo: videoDetail.value?.brand?.logo,
              showCta: false,
              showMore: true,
              moreBtnPosition: "after-description",
            },
            defaultFocus: props.isActive,
            triggerIntercept: () => {
              // 如果是划走而暂停视频显示表单，则拦截掉
              if (!props.isActive) {
                return false;
              }
              return true;
            },

            getFullscreenElement: () => {
              return (
                containerElem.closest(".c-mobile-player-item") || containerElem
              );
            },
            clickMoreCallback: () => {
              emit("click-description");
              return true;
            },
          };

          // 必须传语言名字符串；传 Ref 会导致播放器密码面板 i18n 里 trim 崩溃 → 移动端黑屏
          let defaultLanguage = languageStore.currentLanguage;
          if (lang.value) {
            const config = languageStore.getLanguageConfig(lang.value);
            if (config) {
              defaultLanguage = config.name;
            }
          }
          if (defaultLanguage) {
            options.defaultLanguage = defaultLanguage;
          }

          if (props.videoId === videoDetail.value?.sourceVideoId) {
            options.isSeoPage = true;

            // 拦截语言切换
            if (langSwitchInject.switchCallback) {
              const switchCallback = langSwitchInject.switchCallback;
              options.switchLanguageIntercept = (language: string) => {
                const config = languageStore.getLanguageConfig(language);
                if (config) {
                  switchCallback(config);
                }
                return false;
              };
            }

            options.seoPageLanguage = defaultLanguage;
          }

          vodPlayer = new VodPlayer(containerElem, options);
          bindFitOnViewportChange();

          if (needsPasswordInput()) {
            void waitForPasswordPanel(containerElem).then(() => {
              bindFitOnViewportChange();
              resolve(vodPlayer);
            });
          } else {
            vodPlayer.on("loadedmetadata", () => {
              bindFitOnViewportChange();
              emitter.emit(EmitterEvents.SlideVideoLoaded);
              resolve(vodPlayer);
            });
          }

          if (vodPlayer.videoStore) {
            vodPlayer.videoStore.initCount(20);
          }

          if (props.videoId === videoDetail.value?.sourceVideoId) {
            listenPlayerEvents();
          }
        })();
      });
    }

    return initPromise;
  }

  function showPlayLoading() {
    playLoading.value = true;
    playBtnRef.value?.classList.add("is-loading");
  }

  function hidePlayLoading() {
    playLoading.value = false;
    playBtnRef.value?.classList.remove("is-loading");
  }

  /** 用户点击 SSR 播放按钮：先展示 loading，待播放器初始化完成再播放并隐藏封面 */
  async function handlePlayClick() {
    if (playLoading.value) {
      return;
    }
    markStartup("play-click");
    showPlayLoading();
    await nextTick();

    initPlayer();
    if (typeof initPromise === "undefined") {
      await nextTick();
      initPlayer();
    }
    if (typeof initPromise === "undefined") {
      hidePlayLoading();
      return;
    }
    try {
      await initPromise;
      const passwordPanelReady = !!containerRef.value?.querySelector(
        ".kwplayer-password-panel",
      );
      // 密码视频：面板未挂上时保留封面，避免只剩 visibility:hidden 的黑屏
      if (!needsPasswordInput() || passwordPanelReady) {
        posterVisible.value = false;
      }
      if (!needsPasswordInput()) {
        toPlay();
      }
      if (vodPlayer) {
        vodPlayer.videoFocus = true;
      }
    } finally {
      hidePlayLoading();
    }
  }

  /** 监听播放器事件 */
  function listenPlayerEvents() {
    vodPlayer?.on("subtitle-loaded", (list: any) => {
      playerStore.$patch({
        subtitleList: list as SubtitleItem[],
      });
    });

    vodPlayer?.on("timeupdate", () => {
      playerStore.$patch({
        currentTime: vodPlayer?.currentTime || 0,
      });
    });
  }

  /**
   * 销毁播放器
   */
  function destroyPlayer() {
    unbindFitOnViewportChange?.();

    if (vodPlayer) {
      vodPlayer.destroy();
      vodPlayer = undefined;
    }

    initPromise = undefined;
    posterVisible.value = true;
  }

  function getVideoElem() {
    const containerElem = unref(containerRef);
    if (!containerElem) {
      return;
    }

    const videoElem = containerElem.querySelector("video");
    return videoElem;
  }

  function fitPlayerToContainer() {
    const containerElem = unref(containerRef);
    if (!containerElem) {
      return;
    }

    resetMobileWatchPlayerSize(containerElem, {
      isFullscreen: isDocumentFullscreen(document),
    });
  }

  function bindFitOnViewportChange() {
    if (!import.meta.client) {
      return;
    }

    if (!onFitViewport) {
      onFitViewport = () => {
        window.setTimeout(fitPlayerToContainer, 0);
        window.setTimeout(fitPlayerToContainer, 300);
      };
    }
    const onFit = onFitViewport;

    if (!fitBound) {
      fitBound = true;
      document.addEventListener("fullscreenchange", onFit);
      window.addEventListener("orientationchange", onFit);
      window.visualViewport?.addEventListener("resize", onFit);
    }

    const videoElem = getVideoElem();
    if (videoElem && !videoFitBound) {
      videoFitBound = true;
      videoElem.addEventListener(
        "webkitendfullscreen",
        onFit as EventListener,
      );
    }

    unbindFitOnViewportChange = () => {
      if (onFitViewport) {
        document.removeEventListener("fullscreenchange", onFitViewport);
        window.removeEventListener("orientationchange", onFitViewport);
        window.visualViewport?.removeEventListener("resize", onFitViewport);
        getVideoElem()?.removeEventListener(
          "webkitendfullscreen",
          onFitViewport as EventListener,
        );
      }
      unbindFitOnViewportChange = undefined;
      fitBound = false;
      videoFitBound = false;
      onFitViewport = undefined;
    };
  }

  /** 触发播放 */
  function toPlay() {
    const videoElem = getVideoElem();
    if (!videoElem) {
      return;
    }

    vodPlayer.play();
  }

  /** 触发暂停 */
  function toPause() {
    const videoElem = getVideoElem();
    if (!videoElem) {
      return;
    }
    vodPlayer.pause();
  }

  /**
   * 检查当前播放器是否可以初始化。
   * 点击前预初始化相邻 slide，但播放器容器保持 hidden，由 SSR 封面+按钮覆盖首屏。
   */
  function checkInitPlayer() {
    if (
      typeof props.activeIndex === "undefined" ||
      typeof props.sliderIndex === "undefined"
    ) {
      return;
    }

    // 移动端首屏只预初始化相邻 1 个 slide，避免多个播放器/HLS 请求抢 LCP 资源。
    const initCount = 1;
    const initStartIndex = props.activeIndex - initCount;
    const initEndIndex = props.activeIndex + initCount;
    const canInit =
      initStartIndex <= props.sliderIndex && initEndIndex >= props.sliderIndex;
    if (canInit) {
      initPlayer();
      checkActivePause();
    }

    // 需要销毁
    const destroyCount = 20;
    const destroyStartIndex = props.activeIndex - destroyCount;
    const destroyEndIndex = props.activeIndex + destroyCount;
    const needDestroy =
      destroyStartIndex > props.sliderIndex ||
      destroyEndIndex < props.sliderIndex;
    if (needDestroy) {
      destroyPlayer();
    }
  }

  /** 划走非激活 slide 时暂停；不自动起播，播放仅由 handlePlayClick 触发 */
  async function checkActivePause() {
    if (typeof initPromise === "undefined") {
      return;
    }

    await initPromise;

    if (props.isActive) {
      vodPlayer?.setHlsForwardBuffer?.("playing");
      if (vodPlayer) {
        vodPlayer.videoFocus = true;
      }
    } else {
      toPause();
      vodPlayer?.setHlsForwardBuffer?.("startup");
      if (vodPlayer) {
        vodPlayer.videoFocus = false;
      }
    }
  }

  watch(
    () => [props.sliderIndex, props.activeIndex],
    () => {
      checkInitPlayer();
      checkActivePause();
    },
  );

  onMounted(() => {
    const hadEarlyPlayIntent =
      import.meta.client &&
      (window as Window & { __kwPlayPending?: number }).__kwPlayPending === 1;
    if (hadEarlyPlayIntent) {
      delete (window as Window & { __kwPlayPending?: number }).__kwPlayPending;
    }
    checkInitPlayer();
    if (hadEarlyPlayIntent) {
      void handlePlayClick();
    }
  });

  onBeforeUnmount(() => {
    destroyPlayer();
  });

  useEmitterListener(EmitterEvents.SetPlayerCurrentTime, (time: number) => {
    if (props.videoId !== videoDetail.value?.sourceVideoId) {
      return;
    }

    playerStore.$patch({
      currentTime: time,
    });
    if (vodPlayer) {
      vodPlayer.currentTime = time;
    }
  });

  return {
    containerRef,
    playBtnRef,
    posterUrl,
    posterTitle,
    posterVisible,
    posterCovering,
    playLoading,
    isLandscape,
    handlePlayClick,
    watermark,
    initPlayer,
    destroyPlayer,
    toPlay,
    toPause,
  };
};
