import { useEmbedIframe } from './use-embed-iframe';
import { useSlideSwiper } from './use-slide-swiper';
import { emitter, EmitterEvents } from '~/hooks/use-event-emitter';
import { useSlideStore } from '~/stores/use-slide-store';

export const useVideoSlide = () => {
  const slideStore = useSlideStore();

  // 嵌入 iframe 处理
  useEmbedIframe();

  // 轮播处理
  const { onActiveIndexChange, onSwiper, toPrevSlide, toNextSlide, prevDisabled, nextDisabled, onWheel } = useSlideSwiper();

  onMounted(() => {
    slideStore.initAlbumList();
  });

  function hideTips() {
    emitter.emit(EmitterEvents.SlideHideTips);
  }

  return {
    onActiveIndexChange,
    prevDisabled,
    nextDisabled,
    onSwiper,
    toPrevSlide,
    toNextSlide,
    hideTips,
    onWheel,
  };
};
