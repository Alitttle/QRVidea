/**
 * 滚动位置记忆功能
 * 用于在首页和分类页之间导航时记住滚动位置
 */

const STORAGE_KEY_PREFIX = 'kingsway_scroll_position_';
const EXPIRY_DAYS = 7; // 1周有效期
const EXPIRY_MS = EXPIRY_DAYS * 24 * 60 * 60 * 1000;

interface ScrollPositionData {
  scrollY: number;
  timestamp: number;
}

/**
 * 获取存储键名
 */
function getStorageKey(path: string): string {
  return `${STORAGE_KEY_PREFIX}${path}`;
}

/**
 * 保存滚动位置
 */
export function saveScrollPosition(path: string, scrollY: number): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    const data: ScrollPositionData = {
      scrollY,
      timestamp: Date.now(),
    };
    localStorage.setItem(getStorageKey(path), JSON.stringify(data));
  } catch (error) {
    console.warn('Failed to save scroll position:', error);
  }
}

/**
 * 恢复滚动位置
 */
export function restoreScrollPosition(path: string): number | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const stored = localStorage.getItem(getStorageKey(path));
    if (!stored) {
      return null;
    }

    const data: ScrollPositionData = JSON.parse(stored);
    const now = Date.now();

    // 检查是否过期
    if (now - data.timestamp > EXPIRY_MS) {
      localStorage.removeItem(getStorageKey(path));
      return null;
    }

    return data.scrollY;
  } catch (error) {
    console.warn('Failed to restore scroll position:', error);
    return null;
  }
}

/**
 * 清除滚动位置
 */
export function clearScrollPosition(path: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    localStorage.removeItem(getStorageKey(path));
  } catch (error) {
    console.warn('Failed to clear scroll position:', error);
  }
}

/**
 * 清除所有过期的滚动位置
 */
export function clearExpiredScrollPositions(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    const keys = Object.keys(localStorage);
    const now = Date.now();

    keys.forEach((key) => {
      if (key.startsWith(STORAGE_KEY_PREFIX)) {
        const stored = localStorage.getItem(key);
        if (stored) {
          try {
            const data: ScrollPositionData = JSON.parse(stored);
            if (now - data.timestamp > EXPIRY_MS) {
              localStorage.removeItem(key);
            }
          } catch {
            // 如果解析失败，也清除
            localStorage.removeItem(key);
          }
        }
      }
    });
  } catch (error) {
    console.warn('Failed to clear expired scroll positions:', error);
  }
}

/**
 * 使用滚动位置记忆的 composable
 */
export function useScrollPosition(pagePath: string) {
  const savedScrollY = ref<number | null>(null);
  let scrollTimer: ReturnType<typeof setTimeout> | null = null;

  // 恢复滚动位置
  function restore() {
    const scrollY = restoreScrollPosition(pagePath);
    if (scrollY !== null) {
      savedScrollY.value = scrollY;
      // 使用 nextTick 确保 DOM 已渲染
      nextTick(() => {
        window.scrollTo({
          top: scrollY,
          behavior: 'instant',
        });
      });
    }
  }

  // 保存滚动位置（防抖）
  function save() {
    if (scrollTimer) {
      clearTimeout(scrollTimer);
    }

    scrollTimer = setTimeout(() => {
      const scrollY = window.scrollY || window.pageYOffset || 0;
      saveScrollPosition(pagePath, scrollY);
    }, 150); // 150ms 防抖
  }

  // 监听滚动事件
  function setupScrollListener() {
    if (typeof window === 'undefined') {
      return;
    }

    window.addEventListener('scroll', save, { passive: true });
  }

  // 移除滚动监听
  function removeScrollListener() {
    if (typeof window === 'undefined') {
      return;
    }

    window.removeEventListener('scroll', save);
    if (scrollTimer) {
      clearTimeout(scrollTimer);
      scrollTimer = null;
    }
  }

  // 页面卸载时保存
  function handleBeforeUnload() {
    const scrollY = window.scrollY || window.pageYOffset || 0;
    saveScrollPosition(pagePath, scrollY);
  }

  onMounted(() => {
    // 清除过期数据
    clearExpiredScrollPositions();
    // 恢复滚动位置
    restore();
    // 设置滚动监听
    setupScrollListener();
    // 页面卸载时保存
    window.addEventListener('beforeunload', handleBeforeUnload);
  });

  onBeforeUnmount(() => {
    // 移除监听
    removeScrollListener();
    window.removeEventListener('beforeunload', handleBeforeUnload);
    // 最后保存一次
    const scrollY = window.scrollY || window.pageYOffset || 0;
    saveScrollPosition(pagePath, scrollY);
  });

  return {
    savedScrollY,
    restore,
    save,
  };
}

