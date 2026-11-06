import { useEventListener, useResizeObserver } from "@vueuse/core";
import { isNumber } from "lodash-es";
import type { CSSProperties } from "vue";

export const useRightPosition = () => {
  const rightRef = ref<HTMLElement>();

  const top = ref<number>();

  const rightStyle = computed(() => {
    const styles: CSSProperties = {};

    if (isNumber(top.value)) {
      styles.top = `${top.value * -1}px`;
    }

    return styles;
  });

  function computedTop() {
    if (!rightRef.value) return;

    if (rightRef.value.offsetHeight === 0) {
      return;
    }

    let stickyTop = rightRef.value.offsetHeight - window.innerHeight + 24;
    if (stickyTop < 0) {
      stickyTop = -24;
    }
    top.value = stickyTop;
  }

  useEventListener(window, 'scroll', computedTop);

  useResizeObserver(rightRef, computedTop);

  onMounted(() => {
    computedTop();
  });

  return {
    rightRef,
    rightStyle,
  };
};
