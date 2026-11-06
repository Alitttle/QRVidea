import { useRequestApi, type RequestFunction } from "../use-request-api";

export interface ListResponse<T> {
  list: T[];
}

export interface ListParams {
  size: number;
  offset?: number;
}

/**
 * 根据偏移量获取列表
 * @param requestList 请求方法
 * @param options 配置
 * @returns 
 */
export const useOffsetList = <T>(requestList: RequestFunction<ListResponse<T>, [ListParams]>, options: {
  list?: Ref<T[]>,
  isNoMore?: Ref<boolean>,
  /** 默认是否为空 */
  defaultNoMore?: boolean,
  size?: number,
  requestCallback?: () => void,
} = {}) => {
  const size = options.size ?? 10;

  const list = options.list ?? ref<T[]>([]);

  const isNoMore = options.isNoMore ?? ref(options.defaultNoMore ?? false);

  const { request: getNextList } = useRequestApi(async () => {
    if (isNoMore.value) {
      return;
    }

    const data = await requestList({
      size,
      offset: list.value.length === 0 ? undefined : list.value.length,
    });

    list.value = [...list.value, ...data.list] as any;
    isNoMore.value = data.list.length < size;

    await nextTick();
    options.requestCallback?.();
  });

  return {
    list,
    isNoMore,
    getNextList,
  };
};
