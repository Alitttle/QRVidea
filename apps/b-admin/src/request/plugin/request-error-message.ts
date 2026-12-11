// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore  该模块无类型声明，但运行时存在
import Toast from '@polyv/polyv-ui/lib-admin/toast';
import type { RequestPlugin } from '@polyv/request-core/plugins';
import type { RequestOptions, RequestResult } from '@polyv/request-core';
import {
  getAuthFailureCode,
  isAuthFailureCode,
  isForbiddenManageSession
} from '@/utils/auth-session';
import { formatRequestErrorMessage } from './format-request-error-message';
import { isPublicAuthPath } from '../public-auth-paths';
import { handleAuthSessionFailure } from './auth-session-redirect';
import { TOKEN_KEY } from '@/utils/const';

export type RequestFeedbackOptions = RequestOptions & {
  suppressErrorToast?: boolean;
};

const TOAST_DEDUPE_WINDOW = 1200;
let lastToastMessage = '';
let lastToastAt = 0;

function showErrorToast(message: string): void {
  const now = Date.now();
  if (
    message === lastToastMessage &&
    now - lastToastAt < TOAST_DEDUPE_WINDOW
  ) {
    return;
  }
  lastToastMessage = message;
  lastToastAt = now;
  (Toast as any).error?.(message);
}

/**
 * 全局请求错误提示插件
 * 1. 当接口响应 code 不在成功范围（0、200）时，弹出错误提示
 * 2. 当请求本身抛出异常时（网络错误、状态码非 2xx 等），捕获异常并提示
 */
export class RequestErrorMessagePlugin implements RequestPlugin {
  needRaw: boolean;
  constructor(needRaw = false) {
    this.needRaw = needRaw;
  }
  /**
   * 响应拦截
   */
  interceptResponse(
    result: RequestResult,
    options?: RequestFeedbackOptions
  ): RequestResult {
    if (!result) {
      // result 为空一般代表请求被拦截或者发生错误，这里交给 catch 处理
      return result;
    }

    const { data } = result as any;
    if (this.needRaw) {
      return data;
    }
    const isPublicAuth = isPublicAuthPath(options?.requestUrl);
    // data 可能不是对象，这里做一下兜底
    if (data && typeof data === 'object') {
      const code: number | undefined = (data as any).statusCode;
      const msg = formatRequestErrorMessage(data);
      const authFailureCode = getAuthFailureCode(data);
      const forbiddenSession = isForbiddenManageSession(data);
      // 只有 401/11 代表会话失效；403 可能是已登录但无操作权限。
      if (
        !isPublicAuth &&
        (isAuthFailureCode(authFailureCode) || forbiddenSession)
      ) {
        handleAuthSessionFailure(options?.headers?.[TOKEN_KEY]);
      }
      // 登录、注册等认证入口由页面展示具体业务错误，避免重复 Toast。
      if (
        !isPublicAuth &&
        !options?.suppressErrorToast &&
        !isAuthFailureCode(authFailureCode) &&
        !forbiddenSession &&
        code !== undefined &&
        code !== 0 &&
        code !== 200
      ) {
        showErrorToast(msg);
      }
      // The status plugin reduces errors to statusCode, losing the trial code
      // that inline feedback needs for localization.
      if (
        options?.suppressErrorToast &&
        code !== undefined && code !== 0 && code !== 200 &&
        typeof data.code === 'string' && data.code.startsWith('TRIAL_')
      ) {
        throw data;
      }
    }

    return result;
  }

  /**
   * 捕获异常（网络错误、非 2xx 等）
   */
  interceptCatch(
    error: any,
    options?: RequestFeedbackOptions
  ): Promise<never> {
    const requestUrl =
      options?.requestUrl ||
      error?.config?.url ||
      error?.response?.config?.url;
    const isPublicAuth = isPublicAuthPath(requestUrl);
    if (isPublicAuth) {
      // 认证页面的 catch 会使用 formatRequestErrorMessage 展示具体原因。
      return Promise.reject(error);
    }
    const authFailureCode = getAuthFailureCode(error);
    if (
      isAuthFailureCode(authFailureCode) ||
      isForbiddenManageSession(error)
    ) {
      handleAuthSessionFailure(options?.headers?.[TOKEN_KEY]);
      return Promise.reject(error);
    }

    if (!options?.suppressErrorToast) {
      showErrorToast(formatRequestErrorMessage(error));
    }
    return Promise.reject(error);
  }
}
