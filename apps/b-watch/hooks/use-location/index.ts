import { useProjectEnv } from "../use-project-env";
import {
  isLocalDevHost,
  X_KINGSWAY_PROXY_ORIGINAL_HOST,
} from "../use-request-api/custom-host";

function hostnameFromHostHeader(raw?: string) {
  const host = String(raw || "")
    .split(",")[0]
    .trim()
    .split(":")[0]
    .trim()
    .toLowerCase();
  return host;
}

function hostnameFromUrl(raw?: string) {
  const value = String(raw || "").trim();
  if (!value) return "";
  try {
    const href = /^[a-z][a-z0-9+.-]*:\/\//i.test(value)
      ? value
      : `https://${value}`;
    return hostnameFromHostHeader(new URL(href).hostname);
  } catch {
    return hostnameFromHostHeader(value);
  }
}

function isKingswayEdgeHost(host?: string) {
  const h = String(host || "").toLowerCase();
  return (
    h === "watch.kingswayvideo.com" ||
    h === "cn.kingswayvideo.com" ||
    h.endsWith(".igeeker.org")
  );
}

/** 平台观看域（非客户 CNAME）：与 PLATFORM_DEFAULT_HOSTS 中 Qrveo/Pages 对齐 */
const PLATFORM_WATCH_HOSTS = new Set([
  "v.qrveo.com",
  "pre-v.qrveo.com",
  "qrveo-front.pages.dev",
  "qrveo-front-pre.pages.dev",
]);

export const useLocation = () => {
  const requestURL = useRequestURL();
  const errorStore = useErrorStore();
  const requestHeaders = import.meta.server
    ? useRequestHeaders([
        X_KINGSWAY_PROXY_ORIGINAL_HOST,
        "x-forwarded-host",
        "x-original-host",
        "referer",
        "host",
      ])
    : {};

  const { getProjectEnv } = useProjectEnv();

  /**
   * 获取当前页面完整 URL
   * @returns 当前页面的完整 URL
   */
  function getCurrentUrl() {
    if (import.meta.server) {
      return requestURL.href;
    }

    return window.location.href;
  }

  function hostnameFromEnvReferer() {
    const envReferer = getProjectEnv("NUXT_SERVICE_API_REFEER");
    if (!envReferer) return "";
    return hostnameFromUrl(envReferer) || hostnameFromHostHeader(envReferer);
  }

  function getHostname() {
    if (import.meta.client) {
      const host = window.location.hostname;
      if (!isLocalDevHost(host)) return host;
      return hostnameFromEnvReferer() || host;
    }
    // Referer 是上一页（后台预览入口等），不能当当前站点域名。
    // 否则首次打开用后台域名查 cname，刷新才用访客域名。
    // 本地 127.0.0.1 也不是站点 cname，回落到 NUXT_SERVICE_API_REFEER。
    const candidates = [
      hostnameFromHostHeader(requestHeaders[X_KINGSWAY_PROXY_ORIGINAL_HOST]),
      hostnameFromHostHeader(requestHeaders["x-forwarded-host"]),
      hostnameFromHostHeader(requestHeaders["x-original-host"]),
      hostnameFromHostHeader(requestHeaders.host),
      requestURL.hostname,
    ].filter(Boolean);
    const visitor = candidates.find(
      (host) => !isKingswayEdgeHost(host) && !isLocalDevHost(host),
    );
    if (visitor) {
      return visitor;
    }
    return hostnameFromEnvReferer() || candidates[0] || requestURL.hostname;
  }

  function isWatchKingsway() {
    const hostname = getHostname().toLowerCase();
    const arrs = [
      "watch.kingswayvideo.com",
      "cn.kingswayvideo.com",
      "dev-qa-kingsway.igeeker.org",
    ];
    return arrs.some((item) => hostname.includes(item));
  }

  function isPlatformWatchHost(hostname: string) {
    const host = hostname.toLowerCase();
    if (/\.kingswayvideo\.com$/.test(host)) {
      return true;
    }
    return PLATFORM_WATCH_HOSTS.has(host);
  }

  /**
   * 当前是否是 cname 域名
   */
  function isCname() {
    const hostname = getHostname().toLowerCase();

    // 这个域名给 ben 单独测试用，所以当作是 cname
    if (isWatchKingsway()) {
      return true;
    }

    return !isPlatformWatchHost(hostname);
  }

  function checkCname(notCnameNeedSetError = true) {
    if (!isCname()) {
      if (notCnameNeedSetError) {
        errorStore.$patch({
          errorCode: 404,
        });
      }

      return Promise.reject(new Error("not cname"));
    }

    return Promise.resolve();
  }

  return {
    getCurrentUrl,
    getHostname,
    isCname,
    checkCname,
    isWatchKingsway,
  };
};
