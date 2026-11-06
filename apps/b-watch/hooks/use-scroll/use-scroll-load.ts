import { useEventListener } from "@vueuse/core";

export const useScrollLoad = (options: {
  nextCallback?: () => unknown;
  scrollRef?: Ref<HTMLDivElement>;
  /** 滚动方向，默认：vertical */
  direction?: 'horizontal' | 'vertical';
} = {}) => {
  const scrollRef = options.scrollRef ?? ref<HTMLDivElement>();

  const direction = options.direction ?? 'vertical';

  function onScroll(event: Event) {
    const target = event.target as Element;
    if (!target) {
      return;
    }
    const { scrollTop, scrollHeight, clientHeight, scrollLeft, scrollWidth, clientWidth } = target;

    let toNextCallback = false;

    if (direction === 'vertical' && scrollTop + clientHeight >= scrollHeight - clientHeight * 0.2) {
      toNextCallback = true;
    }

    if (direction === 'horizontal' && scrollLeft + clientWidth >= scrollWidth - clientWidth * 0.2) {
      toNextCallback = true;
    }

    if (toNextCallback) {
      options.nextCallback?.();
    }
  }

  useEventListener(scrollRef, 'scroll', onScroll);

  return {
    scrollRef,
  };
};