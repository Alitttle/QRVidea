import type { AxiosError, AxiosInstance, AxiosResponse } from "axios";
import axios from "axios";
import type { ServerProjectEnv } from "../use-project-env";
import { resolveApiBaseURL } from "../../utils/resolveApiBaseURL";
import { isLocalDevHost, X_KINGSWAY_PROXY_ORIGINAL_HOST } from "./custom-host";

declare module "axios" {
  interface AxiosRequestConfig {
    /** 是否是调试模式 */
    isDebug?: boolean;
    /** 是否捕获错误 */
    catchError?: boolean;
  }
}

interface ApiResponse<T = any> {
  statusCode: number;
  data: T;
  message?: string;
}

function hostnameFromHostHeader(raw?: string) {
  return String(raw || "")
    .split(",")[0]
    .trim()
    .split(":")[0]
    .trim()
    .toLowerCase();
}

function isKingswayEdgeHost(host?: string) {
  const h = String(host || "").toLowerCase();
  return (
    h === "watch.kingswayvideo.com" ||
    h === "cn.kingswayvideo.com" ||
    h.endsWith(".igeeker.org")
  );
}

const getHostname = () => {
  const headers = useRequestHeaders([
    X_KINGSWAY_PROXY_ORIGINAL_HOST,
    "x-forwarded-host",
    "x-original-host",
    "host",
  ]);
  const candidates = [
    hostnameFromHostHeader(headers[X_KINGSWAY_PROXY_ORIGINAL_HOST]),
    hostnameFromHostHeader(headers["x-forwarded-host"]),
    hostnameFromHostHeader(headers["x-original-host"]),
    hostnameFromHostHeader(headers.host),
  ].filter(Boolean);
  const visitor = candidates.find(
    (host) => !isKingswayEdgeHost(host) && !isLocalDevHost(host),
  );
  return visitor || candidates[0] || "";
};

const isServerRequestLogEnabled = () =>
  import.meta.server && process.env.NUXT_ENABLE_REQUEST_LOG === "true";

function summarizeRequestResult(data: unknown) {
  if (Array.isArray(data)) {
    return `Array(length=${data.length})`;
  }

  if (data && typeof data === "object") {
    const keys = Object.keys(data as Record<string, unknown>);
    return `Object(keys=${keys.slice(0, 8).join(",")}${keys.length > 8 ? ",..." : ""})`;
  }

  return String(data);
}

/**
 * 注意一定要在具有上下文的地方使用
 * @param getProjectEnv
 * @returns
 */
export const useAxiosArgs = (
  getProjectEnv: (key: keyof ServerProjectEnv) => string,
) => {
  try {
    // SSR cannot use relative paths; prefer in-cluster NUXT_SERVICE_API_DOMAIN.
    const baseURL = resolveApiBaseURL({
      isServer: import.meta.server,
      clientApiDomain: getProjectEnv("NUXT_CLIENT_API_DOMAIN"),
      serviceApiDomain: process.env.NUXT_SERVICE_API_DOMAIN,
    });
    const envReferer = getProjectEnv("NUXT_SERVICE_API_REFEER");
    const host = getHostname();
    return {
      baseURL,
      envReferer,
      host,
    };
  } catch (error) {
    errorLogger("useAxiosArgs使用错误", error);
    errorLogger(new Error("useAxiosArgs使用错误栈").stack);
    throw error;
  }
};

export const useAxios = (options: {
  baseURL: string;
  envReferer: string;
  host?: string;
}) => {
  const { baseURL, envReferer, host } = options;
  const errorStore = useErrorStore();

  const errorData = reactive<{
    errorCode: number | undefined;
    errorMessage: string | undefined;
  }>({
    errorCode: undefined,
    errorMessage: undefined,
  });

  function setError(code: number | undefined, message?: string) {
    errorData.errorCode = code;
    errorData.errorMessage = message;
    errorStore.setError(code, message);
  }

  let kingswayApi: AxiosInstance | undefined;

  function createAxios() {
    if (isServerRequestLogEnabled()) {
      console.info(
        `
        NuxtApp exists: ${!!tryUseNuxtApp()}
        baseURL: ${baseURL}
        envReferer: ${envReferer}
        host: ${host}
        `,
      );
    }

    const axiosInstance = axios.create({
      baseURL,
    });

    // 添加请求拦截器
    axiosInstance.interceptors.request.use(
      (config) => {
        // 如果是服务端请求，添加 referer 头
        if (import.meta.server) {
          config.headers = config.headers || {};
          let referer = "";
          // 优先用当前访客域名，避免后台预览入口的 Referer 盖住站点 cname。
          // 本地 127.0.0.1 不是站点，改用 NUXT_SERVICE_API_REFEER。
          if (host && !isLocalDevHost(host)) {
            referer = `https://${host}`;
          } else if (envReferer) {
            referer = envReferer.startsWith("http")
              ? envReferer
              : `https://${envReferer}`;
          }

          if (referer) {
            config.headers.Referer = referer;
          }
        }

        return config;
      },
      (error) => {
        errorLogger("request error:", error);
        return Promise.reject(error);
      },
    );

    // 添加响应拦截器
    axiosInstance.interceptors.response.use(
      <T>(response: AxiosResponse<ApiResponse<T>>) => {
        const { data: apiResponse } = response;

        if (apiResponse.statusCode === 200) {
          if (response.config.catchError) {
            setError(undefined);
          }
          // 如果状态码是 200，直接返回 data
          return {
            ...response,
            data: apiResponse.data,
          };
        }

        errorLogger("apiResponse:", apiResponse);

        if (response.config.catchError) {
          setError(apiResponse.statusCode, apiResponse.message);
        }

        // 如果状态码不是 200，抛出错误
        return Promise.reject(new Error(apiResponse.message || "请求失败"));
      },
      (err) => {
        const error = err as AxiosError;
        const requestOptions = error.config;
        const apiResponse = error.response?.data as ApiResponse | undefined;
        const message =
          (typeof apiResponse?.message === "string" && apiResponse.message) ||
          (error.response?.status === 429 ? "too many requests" : undefined);

        errorLogger("axios error:", error);

        if (requestOptions?.catchError && apiResponse) {
          setError(apiResponse.statusCode, apiResponse.message);
        }

        if (message) {
          return Promise.reject(new Error(message));
        }

        // 处理网络错误等
        return Promise.reject(error);
      },
    );

    return axiosInstance;
  }

  function getKingswayApi() {
    if (!kingswayApi) {
      kingswayApi = createAxios();
    }

    // 如果是客户端，直接返回 axios 实例
    if (!import.meta.server) {
      return kingswayApi;
    }

    if (!isServerRequestLogEnabled()) {
      return kingswayApi;
    }

    // 如果是服务端，代理 axios 实例，打印请求信息
    return new Proxy(kingswayApi, {
      get(target, prop) {
        const original = target[prop as keyof AxiosInstance];
        // 如果不是函数，直接返回
        if (typeof original !== "function") {
          return original;
        }
        // 是函数，截取函数进行调试
        return function (...args: unknown[]) {
          // 请求uuid, 跟踪请求
          const uuid = generateUUID();
          const baseInfo = `[${uuid}][${host}]`;
          const startTime = Date.now();
          console.info(
            `${baseInfo} 调用方法[${String(prop)}]: ${JSON.stringify(args)}`,
          );
          // 没有返回值，直接返回
          const result = (original as Function).apply(target, args);
          if (!result) {
            return result;
          }
          // 非 Promise 直接打印并返回
          if (
            Object.prototype.toString.call(result) !== "[object Promise]" ||
            !result.then
          ) {
            console.info(
              `${baseInfo} 方法结果[${String(prop)}](非Promise): 结果: ${JSON.stringify(result)}`,
            );
            return result;
          }
          // 如果是 Promise，.then中捕获其结果
          result.then(
            (res: AxiosResponse) => {
              const duration = Date.now() - startTime;
              console.info(
                // 只打印类型, 防止打印过大
                `${baseInfo} 方法结果[${String(prop)}]: 状态: ${res?.status}, 类型: ${typeof res?.data}, 结果: ${res?.data}`,
              );
              console.info(
                `${baseInfo} 请求耗时[${String(prop)}]: ${duration}ms, status: ${res?.status}, data: ${summarizeRequestResult(res?.data)}`,
              );
              return res;
            },
            (err: unknown) => {
              const duration = Date.now() - startTime;
              console.info(
                `${baseInfo} 方法结果[${String(prop)}]: 异常: ${err}`,
              );
              console.info(
                `${baseInfo} 请求耗时[${String(prop)}]: ${duration}ms, error: ${err}`,
              );
              return err;
            },
          );
          return result;
        };
      },
    });
  }

  return {
    errorData,
    getKingswayApi,
  };
};
