import { RequestOptions, RequestResult } from '@polyv/request-core';
import { RequestPlugin } from '@polyv/request-core/plugins';
import {
  getAuthFailureCode,
  isAuthFailureCode
} from '@/utils/auth-session';
import { isPublicAuthPath } from '../public-auth-paths';
import { handleAuthSessionFailure } from './auth-session-redirect';
import { TOKEN_KEY } from '@/utils/const';

export class AuthFailRequestPlugin implements RequestPlugin {
  interceptResponse(
    result: RequestResult,
    options?: RequestOptions
  ): Promise<void> | void {
    if (isPublicAuthPath(options?.requestUrl)) {
      return;
    }

    if (!result || !result.data) {
      return Promise.reject(new Error('未登录'));
    }

    const errorCode = getAuthFailureCode(result.data);
    if (isAuthFailureCode(errorCode)) {
      handleAuthSessionFailure(options?.headers?.[TOKEN_KEY]);
      return Promise.reject(result.data);
    }
  }
}
