import {
  MUTI_CARD_WIDTH_169,
  MUTI_CARD_WIDTH_916,
  SINGLE_CARD_WIDTH_169,
  SINGLE_CARD_WIDTH_916,
} from "~/components/common/image/sizes-presets";
import { ChannelBoxType, ThumbnailRatio } from "~/interface/box-type";
import type { VideoBasicInfo } from "~/interface/video";

export const useBoxStyle = (props: {
  list: (VideoBasicInfo | string)[];
  totalCount?: number;
  ratio: ThumbnailRatio;
  isTitleTop: boolean;
  boxType: ChannelBoxType;
}) => {
  const layoutStore = useLayoutStore();
  const { layoutResponse } = storeToRefs(layoutStore);

  const singleCardWidth = computed(() =>
    props.ratio === ThumbnailRatio.Ratio169
      ? SINGLE_CARD_WIDTH_169
      : SINGLE_CARD_WIDTH_916,
  );

  const multiCardWidth = computed(() =>
    props.ratio === ThumbnailRatio.Ratio169
      ? MUTI_CARD_WIDTH_169
      : MUTI_CARD_WIDTH_916,
  );

  const breakpointSlidesPerView = computed(() => {
    const isVertical = props.ratio === ThumbnailRatio.Ratio916;

    if (props.isTitleTop) {
      if (props.boxType === ChannelBoxType.HeroBox) {
        return {
          mini: 1.3,
          middle: 3,
          large: 3,
        };
      }

      return {
        mini: 1.7,
        middle: isVertical ? 4 : 3,
        large: isVertical ? 5 : 4,
      };
    }

    if (props.boxType === ChannelBoxType.HeroBox) {
      return {
        mini: 1.3,
        middle: 1,
        large: 1,
      };
    }

    return {
      mini: 1.7,
      middle: 1,
      large: 1,
    };
  });

  const slidesPerView = computed(() => {
    const calcPreVicw = breakpointSlidesPerView.value[layoutResponse.value];

    const listCount =
      props.isTitleTop &&
      props.boxType === ChannelBoxType.HeroBox &&
      layoutResponse.value !== LayoutResponse.Mini
        ? Math.max(props.list.length, props.totalCount || 0)
        : props.list.length;

    return Math.min(calcPreVicw, listCount);
  });

  const maxWidth = computed(() => {
    const style: { [key: string]: string | number } = {};
    if (slidesPerView.value <= 0) {
      style.maxWidth = "100%";
      return style;
    }

    if (layoutResponse.value === LayoutResponse.Mini) {
      style.maxWidth = "100%";
      return style;
    }

    if (slidesPerView.value === 1) {
      style.maxWidth = `${singleCardWidth.value}px`;
      return style;
    }

    style.maxWidth = `${multiCardWidth.value * slidesPerView.value + 18 * (slidesPerView.value - 1)}px`;

    if (props.ratio === ThumbnailRatio.Ratio169 && slidesPerView.value > 4) {
      style.maxWidth = "100%";
    }

    if (props.ratio === ThumbnailRatio.Ratio916 && slidesPerView.value > 5) {
      style.maxWidth = "100%";
    }

    return style;
  });

  const padding = computed(() => {
    const style: { [key: string]: string | number } = {};
    if (props.boxType === ChannelBoxType.HeroBox) {
      if (layoutResponse.value === LayoutResponse.Mini) {
        style.padding = "48px 0 48px 20px";
      } else if (layoutResponse.value === LayoutResponse.Middle) {
        style.padding = "72px 0";
      } else if (layoutResponse.value === LayoutResponse.Large) {
        style.padding = "72px 0";
      }
    } else if (layoutResponse.value === LayoutResponse.Mini) {
      style.padding = "48px 0";
    } else if (layoutResponse.value === LayoutResponse.Middle) {
      style.padding = "64px 0";
    } else if (layoutResponse.value === LayoutResponse.Large) {
      style.padding = "64px 0";
    }
    return style;
  });

  const textPadding = computed(() => {
    const style: { [key: string]: string | number } = {};
    if (
      layoutResponse.value === LayoutResponse.Mini &&
      props.boxType === ChannelBoxType.HeroBox
    ) {
      style.paddingRight = "18px";
    }
    return style;
  });

  return {
    slidesPerView,
    breakpointSlidesPerView,
    maxWidth,
    padding,
    textPadding,
  };
};
