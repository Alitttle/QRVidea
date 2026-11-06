import debounce from 'lodash-es/debounce';
import type { Swiper } from "swiper/types";
import { toast } from '~/components/common/toast';
import { useSlideStore } from '~/stores/use-slide-store';

export const useSlideSwiper = () => {
  const { t } = useI18n();

  const slideStore = useSlideStore();
  const { classifyId, activeIndex, albumVideos, isNoPrev, isNoNext } = storeToRefs(slideStore);

  const onActiveIndexChange = debounce((swiper: Swiper) => {
    activeIndex.value = swiper.activeIndex;

    const albumItem = albumVideos.value[activeIndex.value];
    if (classifyId.value) {
      localStorage.setItem(`kingsway-video-flow-position-${classifyId.value}`, albumItem.sourceVideoId);
    }
  }, 200);

  // 在切换到前 4 个或后 4 个时，自动加载数据
  watch(
    () => activeIndex.value,
    () => {
      const length = albumVideos.value.length;
      if (activeIndex.value >= length - 4) {
        slideStore.loadNextList();
      }

      if (activeIndex.value < 4) {
        slideStore.loadPrevList();
      }
    },
  );


  function onSwiper(_swiper: Swiper) {
    slideStore.setSwiper(_swiper);
  }

  const prevDisabled = computed(() => {
    return activeIndex.value === 0 && isNoPrev.value;
  });

  const nextDisabled = computed(() => {
    return activeIndex.value >= albumVideos.value.length - 1 && isNoNext.value;
  });

  function toPrevSlide() {
    if (prevDisabled.value) {
      return;
    }
    slideStore.getSwiper()?.slidePrev();
  }

  function toNextSlide() {
    if (nextDisabled.value) {
      return;
    }
    slideStore.getSwiper()?.slideNext();
  }

  const onWheel = debounce((event: WheelEvent) => {
    if (event.deltaY < 0 && prevDisabled.value) {
      toast.error(t('slide.firstTips'));
    }
  
    if (event.deltaY > 0 && nextDisabled.value) {
      toast.error(t('slide.lastTips'));
    }
  }, 50, { trailing: true, });

  return {
    onActiveIndexChange,
    prevDisabled,
    nextDisabled,
    onSwiper,
    toPrevSlide,
    toNextSlide,
    onWheel,
  };
};
