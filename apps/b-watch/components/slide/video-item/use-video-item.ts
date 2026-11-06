import {
  catalogContactsOverlayOptions,
  videoFormFromDetail,
} from "~/components/catalog/contacts-to-player";
import { useProvidedCatalogPlayerContacts } from "~/hooks/business/use-catalog-player-contacts";
import {
  emitter,
  EmitterEvents,
  useEmitterListener,
} from "~/hooks/use-event-emitter";
import { usePlayerLoader } from "~/hooks/business/use-player-loader";
import { useRouterTool } from "~/hooks/use-router-tool";
import type { VideoDetail } from "~/interface/video";
import { emitFunc, type VueEmit } from "~/utils/vue-utils/emit-utils";
import { PropUtils, type VueProps } from "~/utils/vue-utils/props-utils";

export const videoItemProps = () => ({
  videoId: PropUtils.string,
  /** 是否激活 */
  isActive: PropUtils.bool,
  /** 当前激活的索引 */
  activeIndex: PropUtils.number,
  /** 当前滑块的索引 */
  sliderIndex: PropUtils.number,
  /** 视频详情 */
  videoDetail: PropUtils.object<VideoDetail>(),
  /** 强制移动端播放器皮；未传时跟 UA isMobile。looseBool：PropUtils.bool 默认 true 会把 PC 弹窗锁成手机皮 */
  forceMobile: PropUtils.looseBool,
  /** 对齐移动端观看页：标题 / 时长 / More */
  showWatchChrome: PropUtils.bool.def(false),
  /** 弹窗预览：控制栏常显，避免 move 下移被 overflow 裁掉 */
  persistControls: PropUtils.bool.def(false),
  title: PropUtils.string,
});

export const videoItemEmit = () => ({
  "click-description": emitFunc<void>(),
});

export const useVideoItem = (options: {
  props: VueProps<typeof videoItemProps>;
  emit?: VueEmit<typeof videoItemEmit>;
}) => {
  const { props, emit } = options;

  const browserStore = useBrowserStore();
  const { isMobile } = storeToRefs(browserStore);

  const { langParams } = useRouterTool();
  const catalogContacts = useProvidedCatalogPlayerContacts();

  const containerRef = ref<HTMLDivElement>();

  let vodPlayer: any | undefined;

  let initPromise: Promise<any> | undefined;
  let initGen = 0;

  const { loadPlayer } = usePlayerLoader();

  function catalogOverlay() {
    const contacts = catalogContacts.value;
    if (!contacts) return null;
    const videoForm =
      vodPlayer?.getVidConfig?.()?.player?.forms?.[0] ||
      videoFormFromDetail(props.videoDetail);
    return catalogContactsOverlayOptions(contacts, videoForm);
  }

  function applyWatchChrome() {
    if (!vodPlayer || !props.showWatchChrome) return;
    try {
      vodPlayer.videoInfoConfig = {
        showTitle: true,
        showDescription: true,
        showBrandLogo: false,
        showCta: false,
        showMore: true,
        moreBtnPosition: "after-description",
        title: props.title || "",
      };
    } catch {
      /* 旧播放器没有 videoInfoConfig */
    }
  }

  function applyCatalogOverlay() {
    if (!vodPlayer) return;
    applyWatchChrome();
    const overlay = catalogOverlay();
    if (!overlay) return;
    try {
      if (overlay.inquiryForm) {
        vodPlayer.inquiryFormConfig = overlay.inquiryForm;
      }
      if (overlay.whatsapp) {
        vodPlayer.whatsAppConfig = overlay.whatsapp;
      }
      if (overlay.socialShare) {
        vodPlayer.socialShareConfig = overlay.socialShare;
      }
    } catch {
      /* 播放器半销毁时同步插件不能挡弹窗 */
    }
  }

  function initPlayer() {
    if (!containerRef.value || !props.videoId) {
      return;
    }
    const containerElem = containerRef.value;

    if (!initPromise && !vodPlayer) {
      const gen = initGen;
      initPromise = new Promise<any>((resolve) => {
        (async () => {
          const VodPlayer = await loadPlayer();
          if (gen !== initGen || !containerRef.value) {
            return;
          }

          const lang = langParams.value;

          const forceMobile = props.forceMobile ?? isMobile.value;

          const options: Record<string, unknown> = {
            vid: props.videoId,
            videoDetail: props.videoDetail,
            width: "100%",
            height: "100%",
            muted: false,
            loop: true,
            autoplay: false,
            forceMobile,
            controlBarVisibility: props.persistControls
              ? "always"
              : forceMobile
                ? "hover"
                : undefined,
            controlBarTransition:
              props.persistControls || forceMobile ? "fade" : "move",
            videoInfo: props.showWatchChrome
              ? {
                  showTitle: true,
                  showDescription: true,
                  showBrandLogo: false,
                  showCta: false,
                  showMore: true,
                  moreBtnPosition: "after-description",
                  title: props.title || "",
                }
              : {
                  showTitle: false,
                  showDescription: false,
                },
            defaultFocus: props.isActive,
            defaultLanguage: lang,
            socialShare: {
              // TODO：处理分享链接
              // getShareUrl: () => {
              //   const querys = parse(location.search.replace(/^\?/, ''));
              //   if (querys.embed) {
              //     delete querys.embed;
              //   }
              //   if (querys.iframeId) {
              //     delete querys.iframeId;
              //   }
              //   if (props.videoId) {
              //     querys.videoId = props.videoId;
              //   }
              //   const url = `${location.origin}${location.pathname}?${stringify(querys)}`
              //   return url;
              // }
            },
            triggerIntercept: () => {
              // 如果是划走而暂停视频显示表单，则拦截掉
              if (!props.isActive) {
                return false;
              }
              return true;
            },
          };
          if (props.showWatchChrome) {
            options.fullscreenBtn = true;
            options.clickMoreCallback = () => {
              emit?.("click-description");
              return true;
            };
          }
          if (props.persistControls) {
            options.fullscreenBtn = true;
            if (forceMobile) {
              options.controlBarElem = ["play", "progress", "currentTime"];
            }
          } else if (forceMobile) {
            options.controlBarElem = props.showWatchChrome
              ? ["play", "progress", "currentTime"]
              : ["progress"];
          }
          options.getFullscreenElement = () => {
            return (
              document.querySelector(".c-video-preview-overlay__player-container") ||
              (forceMobile
                ? document.querySelector(".c-mobile-video-swiper")
                : document.querySelector(".c-pc-video-swiper-body-inner"))
            );
          };
          const overlay = catalogOverlay();
          if (overlay) {
            Object.assign(options, overlay);
          }
          vodPlayer = new VodPlayer(containerElem, options, () => {
            if (gen !== initGen) return;
            applyCatalogOverlay();
          });
          if (gen !== initGen) {
            try {
              vodPlayer.destroy?.();
            } catch {
              /* ignore */
            }
            vodPlayer = undefined;
            return;
          }
          applyCatalogOverlay();

          if (vodPlayer.videoStore) {
            vodPlayer.videoStore.initCount(20);
          }

          vodPlayer.on("loadedmetadata", () => {
            if (gen !== initGen) return;
            applyCatalogOverlay();
            emitter.emit(EmitterEvents.SlideVideoLoaded);
            resolve(vodPlayer);
          });
        })();
      });
    }

    return initPromise;
  }

  /**
   * 销毁播放器
   */
  function destroyPlayer() {
    initGen += 1;
    if (vodPlayer) {
      try {
        vodPlayer.destroy();
      } catch {
        /* 半初始化销毁失败不阻断下一次 init */
      }
      vodPlayer = undefined;
    }

    initPromise = undefined;
  }

  function getVideoElem() {
    const containerElem = unref(containerRef);
    if (!containerElem) {
      return;
    }

    const videoElem = containerElem.querySelector("video");
    return videoElem;
  }

  /** 触发播放 */
  function toPlay() {
    const videoElem = getVideoElem();
    if (!videoElem || !vodPlayer) {
      return;
    }

    try {
      vodPlayer.play?.();
    } catch {}
  }

  /** 触发暂停 */
  function toPause() {
    const videoElem = getVideoElem();
    if (!videoElem || !vodPlayer) {
      return;
    }
    try {
      vodPlayer.pause?.();
    } catch {}
  }

  /**
   * 检查当前播放器是否可以初始化
   */
  function checkInitPlayer() {
    if (
      typeof props.activeIndex === "undefined" ||
      typeof props.sliderIndex === "undefined"
    ) {
      return;
    }

    // 预加载
    const initCount = 2;
    const initStartIndex = props.activeIndex - initCount;
    const initEndIndex = props.activeIndex + initCount;
    const canInit =
      initStartIndex <= props.sliderIndex && initEndIndex >= props.sliderIndex;
    if (canInit) {
      initPlayer();
      checkActivePlay();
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

  async function checkActivePlay() {
    if (typeof initPromise === "undefined") {
      return;
    }

    await initPromise;

    if (!vodPlayer) {
      return;
    }

    if (props.isActive) {
      vodPlayer.setHlsForwardBuffer?.("playing");
      toPlay();
      vodPlayer.videoFocus = true;
    } else {
      toPause();
      vodPlayer.setHlsForwardBuffer?.("startup");
      vodPlayer.videoFocus = false;
    }
  }

  watch(
    () => [props.sliderIndex, props.activeIndex],
    () => {
      checkInitPlayer();
      checkActivePlay();
    },
  );

  watch(
    catalogContacts,
    () => {
      applyCatalogOverlay();
    },
    { deep: true },
  );

  function onPlayCurrentVideo() {
    if (props.isActive) {
      toPlay();
    }
  }

  onMounted(() => {
    checkInitPlayer();
  });

  onBeforeUnmount(() => {
    destroyPlayer();
  });

  useEmitterListener(EmitterEvents.SlidePlayCurrentVideo, onPlayCurrentVideo);
  useEmitterListener(EmitterEvents.SlidePauseVideo, toPause);

  return {
    containerRef,
  };
};
