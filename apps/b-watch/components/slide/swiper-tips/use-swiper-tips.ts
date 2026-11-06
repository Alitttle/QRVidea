import { useEventListener } from "@vueuse/core";
import { EmitterEvents, useEmitterListener } from "~/hooks/use-event-emitter";
import { PropUtils, type VueProps } from "~/utils/vue-utils/props-utils";

export const swiperTipsProps = () => ({
  storeKey: PropUtils.string.def('video-album-tips')
});

export const useSwiperTips = (options: {
  props: VueProps<typeof swiperTipsProps>;
}) => {
  const { props } = options;

  const visible = ref(false);
  let visibled = false;

  const storageKey = props.storeKey;

  function onClickClose() {
    localStorage.setItem(storageKey, 'Y');
    visible.value = false;
  }

  useEmitterListener(EmitterEvents.SlideVideoLoaded, () => {
    const res = localStorage.getItem(storageKey);
    if (!res && !visibled) {
      visible.value = true;
      visibled = true;
    }
  });
  
  useEventListener(document, 'click', () => {
    visible.value = false;
  });

  useEmitterListener(EmitterEvents.SlideHideTips, () => {
    visible.value = false;
  });

  return {
    visible,
    onClickClose,
  };
};
