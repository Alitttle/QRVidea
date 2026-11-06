import { formatSeconds } from "@polyv/utils/es/date";
import type { VideoBasicInfo } from "~/interface/video";
import { emitFunc, type VueEmit } from "~/utils/vue-utils/emit-utils";
import { PropUtils, type VueProps } from "~/utils/vue-utils/props-utils";
import { NuxtLink } from "#components";
import { ImagePriority } from "~/components/common/image/types";
import type { ChannelRatioType } from "~/interface/brand-channel";
import { getRouterConfig } from "~/views/video-page/hooks/use-video-page-router";

export const videoCardProps = () => ({
  /** 视频信息 */
  videoInfo: PropUtils.object<VideoBasicInfo>().isRequired,
  /** 显示比例 */
  ratio: PropUtils.oneOfType<ChannelRatioType>([String]),
  /** 是否需要在下方展示标题 */
  needShowTitle: PropUtils.bool.def(true),
  /** 是否视为首屏 LCP 候选图 */
  isLcpImage: PropUtils.bool.def(false),
  imagePriority: PropUtils.enum<ImagePriority>().def(ImagePriority.deferred),
  /** 额外的路由 query（例如来源 channelBoxId） */
  extraQuery: PropUtils.object<Record<string, string | number | undefined>>(),
  /** 图片 sizes 提示（用于响应式资源选择） */
  imageSizes: PropUtils.string,
});

export const videoCardEmits = () => ({
  loaded: emitFunc<{ height: number; elem: HTMLElement }>(),
});

export const useVideoCard = (options: {
  props: VueProps<typeof videoCardProps>;
  emit: VueEmit<typeof videoCardEmits>;
}) => {
  const { props, emit } = options;

  const browserStore = useBrowserStore();
  const { isMobile } = storeToRefs(browserStore);

  const nuxtLinkRef = ref<InstanceType<typeof NuxtLink>>();
  const videoCardRef = ref<HTMLDivElement>();

  /** 视频 id */
  const videoId = computed(() => props.videoInfo.videoId);

  /** 视频链接名 */
  const linkName = computed(
    () => props.videoInfo.linkName || props.videoInfo.videoId,
  );

  /** 视频标题 */
  const videoTitle = computed(() => props.videoInfo.title);

  /** 视频封面 */
  const videoCover = computed(() => props.videoInfo.thumbnailUrl);

  /** 视频时长 */
  const videoDuration = computed(() => {
    const duration = Number(props.videoInfo.duration);

    return formatSeconds(duration, { segments: "auto" });
  });

  const routeTo = computed(() => {
    const routerConfig = getRouterConfig({ linkName: linkName.value });
    const query =
      props.extraQuery && typeof props.extraQuery === "object"
        ? Object.fromEntries(
            Object.entries(props.extraQuery).filter(
              ([, v]) => v !== undefined && v !== null,
            ),
          )
        : undefined;
    return {
      name: routerConfig.name,
      params: routerConfig.params,
      query,
    };
  });

  const linkTarget = computed(() => {
    if (!isMobile.value) {
      return "_blank";
    }
  });

  onMounted(() => {
    if (nuxtLinkRef.value && videoCardRef.value) {
      const linkElem = nuxtLinkRef.value.$el as HTMLElement;
      const cardElem = videoCardRef.value;
      emit("loaded", {
        height: cardElem.clientHeight,
        elem: linkElem,
      });
    }
  });

  return {
    nuxtLinkRef,
    videoCardRef,
    videoId,
    linkName,
    videoTitle,
    videoCover,
    videoDuration,
    linkTarget,
    routeTo,
  };
};
