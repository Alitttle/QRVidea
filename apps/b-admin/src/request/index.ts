import { PolyvRequest } from '@polyv/request-core';
import {
  AuthorizeTokenRequestPlugin,
  TokenMode
} from '@polyv/request-plugin-authorize-token';
import { StatusCodeRequestPlugin } from '@polyv/request-plugin-status-code';
import {
  RequestErrorMessagePlugin,
  type RequestFeedbackOptions
} from './plugin/request-error-message';
import { AuthFailRequestPlugin } from './plugin/auth-fail-request';
import { TOKEN_KEY } from '@/utils/const';
import { resolveApiHost } from '@/utils/vod-private-runtime';
// import { RequestLoadingPlugin } from './plugin/request-loading';

class BaseRestfulAPI extends PolyvRequest<RequestFeedbackOptions> {
  constructor(baseUrl: string) {
    super({
      baseUrl,
      timeout: 10000,
      withCredentials: true,
      requestPlugins: [
        new RequestErrorMessagePlugin(),
        new AuthFailRequestPlugin(),
        new StatusCodeRequestPlugin({
          successCode: [0, 200],
          fields: {
            codeField: 'statusCode'
          }
        }),
        new AuthorizeTokenRequestPlugin({
          responseTokenField: TOKEN_KEY,
          getTokenInfo: () => {
            const token = localStorage.getItem(TOKEN_KEY);
            if (!token) {
              return;
            }
            return Promise.resolve({
              useToken: true,
              token,
              tokenMode: TokenMode.Header,
              tokenField: TOKEN_KEY
            });
          },
          responseTokenCallback: ({ token }) => {
            if (token) {
              window.localStorage.setItem(TOKEN_KEY, token);
            }
          }
        })
        // new RequestLoadingPlugin()
      ]
    });
  }
}

export const request = new BaseRestfulAPI(resolveApiHost());
export { BaseRestfulAPI };
