/**
 * 响应式布局
 */
export enum LayoutResponse {
  /**
   * 最小（0～600），如手机设备
   */
  Mini = "mini",
  /**
   * 中等（751～1280）
   */
  Middle = "middle",
  /**
   * 最大（1281～）
   */
  Large = "large",
}

export const useLayoutStore = defineStore("layout", () => {
  const browserStore = useBrowserStore();

  // SSR 阶段先根据 UA 给出一个可用布局，挂载后再用真实宽度修正。
  const layoutInited = ref(true);

  /**
   * 响应式布局
   */
  const layoutResponse = ref(
    browserStore.isMobile ? LayoutResponse.Mini : LayoutResponse.Large,
  );

  function syncLayoutClass() {
    if (!import.meta.client) {
      return;
    }

    document.documentElement.classList.forEach((className) => {
      if (className.startsWith("g-layout--")) {
        document.documentElement.classList.remove(className);
      }
    });
    document.documentElement.classList.add(`g-layout--${layoutResponse.value}`);
  }

  /**
   * 获取响应式布局
   */
  function getLayoutResponse() {
    if (!import.meta.client) {
      return layoutResponse.value;
    }

    browserStore.initStore();

    const width = document.documentElement.clientWidth;
    if (width < 750) {
      layoutResponse.value = LayoutResponse.Mini;
    } else if (width < 1280) {
      layoutResponse.value = LayoutResponse.Middle;
    } else {
      layoutResponse.value = LayoutResponse.Large;
    }

    syncLayoutClass();
    layoutInited.value = true;

    return layoutResponse.value;
  }

  try {
    syncLayoutClass();
  } catch (e) {}

  return {
    layoutResponse,
    getLayoutResponse,
    layoutInited,
  };
});
