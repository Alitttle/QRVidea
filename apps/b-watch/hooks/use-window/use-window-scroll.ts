export function useWindowScroll(callback: () => unknown, options: {
  nearBottom?: boolean;
} = {}) {
  const { nearBottom = false } = options;

  const scrollY = ref(0);

  /**
   * 是否靠近底部
   */
  function isNearBottom() {
    return window.innerHeight + window.scrollY >= document.body.scrollHeight - 100;
  }

  /** 检查是否显示滚动条 */
  function checkScrollVisible() {
    if (!nearBottom || import.meta.server) {
      return;
    }
    const hasScrollbar = window.innerHeight < document.body.scrollHeight;
    if (!hasScrollbar) {
      callback();
    }
  }

  function handleScroll() {
    scrollY.value = window.scrollY;

    if (nearBottom) {
      if (isNearBottom()) {
        callback();
      }
    } else {
      callback();
    }
  }

  onMounted(() => {
    window.addEventListener('scroll', handleScroll);

    if (!nearBottom) {
      return;
    }

    if (isNearBottom()) {
      callback();
    } else {
      // mounted 下获取的尺寸不一定准确，这里延迟 500ms 后再检查滚动跳是否显示
      setTimeout(() => {
        checkScrollVisible();
      }, 500);
    }
  });

  onUnmounted(() => {
    window.removeEventListener('scroll', handleScroll);
  });

  return {
    scrollY,
    checkScrollVisible,
  };
}