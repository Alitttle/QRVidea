import {
  useOffsetList,
  type ListResponse,
} from "~/hooks/use-pagination/use-offset-list";
import { useWindowScroll } from "~/hooks/use-window/use-window-scroll";

export interface LoadMoreParams {
  size: number;
  offset: number;
}

export interface LoadMoreBoxArgs<T> {
  /** 初始是否没有更多 */
  defaultNoMore: boolean;
  /** 列表响应式数据 */
  list: Ref<T[]>;
  /** 每页数量，默认 8 */
  pageSize?: number;
  /** 是否需要加载更多 */
  needLoadMore: boolean;
  /** 自定义请求函数，返回下一页数据 */
  customNext: (params: LoadMoreParams) => Promise<ListResponse<T>>;
  /** 请求回调（可选） */
  requestCallback?: () => void;
}

/**
 * 懒加载盒子内容：当容器进入视口时触发加载更多
 * 使用方式：
 * const { targetRef } = loadMoreBox({ list, defaultNoMore, customNext })
 * <div ref="targetRef">...</div>
 */
export function loadMoreBox<T = any>(args: LoadMoreBoxArgs<T>) {
  const targetRef = ref<HTMLDivElement>();

  /** 是否没有更多 */
  const isNoMore = ref<boolean>(args.defaultNoMore);
  const isLoading = ref<boolean>(false);

  const { getNextList } = useOffsetList<T>(
    async (params) => {
      const requestSize =
        typeof params.size === "number"
          ? params.size
          : args.pageSize
            ? args.pageSize
            : 8;
      const requestOffset =
        typeof params.offset === "number" ? params.offset : 0;
      return await args.customNext({
        size: requestSize,
        offset: requestOffset,
      });
    },
    {
      list: args.list,
      isNoMore,
      size: args.pageSize ? args.pageSize : 8,
      requestCallback: () => {
        args.requestCallback?.();
      },
    },
  );

  /** 检查当前节点是否在可视区域内 */
  function checkVisible() {
    if (!targetRef.value) {
      return;
    }
    if (!args.needLoadMore) {
      return;
    }

    const rect = targetRef.value.getBoundingClientRect();
    const windowHeight = window.innerHeight;
    const threshold = 100;
    // 只在“接近底部”时触发
    const nearBottom = rect.top <= windowHeight + threshold;

    if (nearBottom && !isNoMore.value && !isLoading.value) {
      isLoading.value = true;
      Promise.resolve(getNextList()).finally(() => {
        isLoading.value = false;
      });
    }
  }

  onMounted(() => {
    if (!args.needLoadMore) {
      // 延迟检查，等待布局稳定
      setTimeout(checkVisible, 500);
    }
  });

  useWindowScroll(() => {
    if (!args.needLoadMore) {
      return;
    }
    checkVisible();
  });

  return {
    targetRef,
    isNoMore,
    getNextList,
  };
}

export default loadMoreBox;
