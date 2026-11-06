import { ref, type Ref } from 'vue';

export type RequestFunction<R, P extends any[] = any> = (...params: P) => Promise<R>;

export interface RequestOptions<R, P extends any[]> {
  /**
   * 请求中响应式对象
   */
  loading?: Ref<boolean>;
  /**
   * 请求中禁用请求
   * @default true
   */
  loadingDisabledRequest?: boolean;
  /**
   * 请求前
   */
  beforeRequest?: () => unknown;
  /**
   * 成功后回调
   */
  onSuccess?: (res: R, ...params: P) => unknown,
  /**
   * 失败后回调
   */
  onFail?: (error: Error, ...params: P) => unknown;
  /**
   * 完成后回调
   */
  onFinally?: (...params: P) => unknown;
}

/**
 * 请求 hook
 * @param fn 请求方法
 */
export const useRequestApi = <R, P extends any[] = any>(fn: RequestFunction<R, P>, options: RequestOptions<R, P> = {}) => {
  const { loadingDisabledRequest = true } = options;

  /**
   * 请求中
   */
  const loading =  options.loading ?? ref(false);

  /**
   * 触发请求
   * @param params 入参
   */
  async function request(...params: P) {
    if (loadingDisabledRequest && loading.value) {
      return;
    }

    if (options.beforeRequest) {
      await options.beforeRequest();
    }

    loading.value = true;
    try {
      const res = await fn(...params);
      loading.value = false;

      options.onSuccess && options.onSuccess(res, ...params);

      return res;
    } catch (e) {
      loading.value = false;
      const error = e as Error;
      if (error.message === 'cancel' || error.message === 'close') {
        throw e;
      }

      options.onFail && options.onFail(error, ...params);

      let errorMessage = '';
      if (typeof error.message === 'string') {
        errorMessage = error.message;
      } else if (Array.isArray(error.message)) {
        errorMessage = error.message[0] || '';
      }

      console.info(errorMessage);
      throw e;
    } finally {
      options.onFinally && options.onFinally(...params);

      loading.value = false;
    }
  }

  return {
    loading,
    request,
  };
};
