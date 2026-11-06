import { useLangSwitchInject } from '~/components/common/lang-switch/use-lang-switch';
import { buildCosImageUrl } from '~/components/common/image/url-utils';
import { usePlayerLoader } from '~/hooks/business/use-player-loader';
import { useEmitterListener } from '~/hooks/use-event-emitter';
import { EmitterEvents } from '~/hooks/use-event-emitter/events';
import { useProjectEnv } from '~/hooks/use-project-env';
import type { SubtitleItem, VodPlayer } from "~/interface/player";
import { emitFunc, type VueEmit } from "~/utils/vue-utils/emit-utils";
import { useVideoPageRouter } from '~/views/video-page/hooks/use-video-page-router';
import {
  catalogContactsOverlayOptions,
  videoFormFromDetail,
} from '~/components/catalog/contacts-to-player';
import { useProvidedCatalogPlayerContacts } from '~/hooks/business/use-catalog-player-contacts';

type OverlayPlayer = VodPlayer & {
  inquiryFormConfig?: unknown;
  whatsAppConfig?: unknown;
  socialShareConfig?: unknown;
  getVidConfig?: () => {
    player?: {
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
};

export const playerEmit = () => ({
  'click-description': emitFunc<void>()
});

export const usePlayer = (_options: {
  emit: VueEmit<typeof playerEmit>,
}, getOptions?: () => Record<string, unknown>) => {
  const videoStore = useVideoStore();
  const { videoId } = storeToRefs(videoStore);

  const languageStore = useLanguageStore();
  const playerStore = usePlayerStore();

  const { getProjectEnv } = useProjectEnv();

  function getClientApiDomain() {
    return getProjectEnv("NUXT_CLIENT_API_DOMAIN");
  }

  const langSwitchInject = useLangSwitchInject();

  const { lang } = useVideoPageRouter();

  const catalogContacts = useProvidedCatalogPlayerContacts();

  const containerRef = ref<HTMLDivElement>();

  let player: OverlayPlayer | undefined;

  let initPromise: Promise<void> | undefined;

  const videoDetail = computed(() => videoStore.videoDetail);

  const posterVisible = ref(true);

  const posterUrl = computed(() =>
    buildCosImageUrl(videoDetail.value?.player?.thumbnailUrl, { quality: 80 }),
  );

  /** 没有封面时不要藏播放器，否则密码面板也会被一起藏住。 */
  const posterCovering = computed(
    () => posterVisible.value && Boolean(posterUrl.value),
  );

  const posterTitle = computed(() => videoDetail.value?.sourceVideoName || '');

  const watermark = computed(
    () => videoDetail.value?.player?.watermark ?? null,
  );

  const { loadPlayer } = usePlayerLoader();

  function applyCatalogOverlay(target: OverlayPlayer | undefined) {
    if (!target) return;
    const contacts = catalogContacts.value;
    if (!contacts) return;
    const videoForm =
      target.getVidConfig?.()?.player?.forms?.[0] ||
      videoFormFromDetail(videoDetail.value);
    const overlay = catalogContactsOverlayOptions(contacts, videoForm);
    if (overlay.inquiryForm) {
      target.inquiryFormConfig = overlay.inquiryForm;
    }
    if (overlay.whatsapp) {
      target.whatsAppConfig = overlay.whatsapp;
    }
    if (overlay.socialShare) {
      target.socialShareConfig = overlay.socialShare;
    }
  }

  /** 初始化播放器 */
  async function initPlayer() {
    if (initPromise) {
      return initPromise;
    }

    initPromise = (async () => {
    const containerElem = containerRef.value;

    const VodPlayer = await loadPlayer();

    if (!containerElem || !videoId.value) {
      return;
    }

    const options: Record<string, unknown> = {
      vid: videoId.value,
      width: '100%',
      height: '100%',
      isSeoPage: true,
      apiDomain: getClientApiDomain(),
      // 私有化观看页不展示播放器底部 Powered by
      showPoweredBy: getProjectEnv('NUXT_ENV_NAME') !== 'private',
      disableDataReport: true,
    };

    // 处理默认语言
    let defaultLanguage = languageStore.currentLanguage;
    if (lang.value) {
      const config = languageStore.getLanguageConfig(lang.value);
      if (config) {
        defaultLanguage = config.name;
        options.defaultLanguage = defaultLanguage;
      }
    }
    options.seoPageLanguage = defaultLanguage;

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

    // 注入已获取的视频详情
    if (videoDetail.value) {
      options.videoDetail = videoDetail.value;
    }

    if (getOptions) {
      const otherOpt = getOptions();
      Object.assign(options, otherOpt);
    }

    const overlay = catalogContactsOverlayOptions(
      catalogContacts.value,
      videoFormFromDetail(videoDetail.value),
    );
    Object.assign(options, overlay);

    player = new VodPlayer(containerElem, options, (instance) => {
      player = instance as OverlayPlayer;
      applyCatalogOverlay(player);
    }) as OverlayPlayer;

    applyCatalogOverlay(player);
    listenPlayerEvents();
    })();

    return initPromise;
  }

  async function handlePlayClick() {
    posterVisible.value = false;
    await initPlayer();
    player?.play();
  }

  /** 监听播放器事件 */
  function listenPlayerEvents() {
    player?.on('subtitle-loaded', (list) => {
      playerStore.$patch({
        subtitleList: list as SubtitleItem[],
      });
    });

    player?.on('timeupdate', () => {
      playerStore.$patch({
        currentTime: player?.currentTime || 0,
      });
    });
  }

  function destroyPlayer() {
    player?.destroy();
    player = undefined;
    initPromise = undefined;
    posterVisible.value = true;
  }

  useEmitterListener(EmitterEvents.SetPlayerCurrentTime, (time: number) => {
    playerStore.$patch({
      currentTime: time,
    });
    if (player) {
      player.currentTime = time;
    }
  });

  onMounted(() => {
    initPlayer();
  });

  onBeforeUnmount(() => {
    destroyPlayer();
  });

  return {
    containerRef,
    posterUrl,
    posterTitle,
    posterVisible,
    posterCovering,
    handlePlayClick,
    watermark,
  };
};
