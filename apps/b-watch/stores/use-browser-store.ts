import { skipHydrate } from 'pinia';
import { resolveIsMobileLayout } from '~/utils/is-mobile-layout';

export const useBrowserStore = defineStore('browser', () => {
  const nuxtApp = useNuxtApp();
  const ssrUserAgent = import.meta.server
    ? useRequestHeaders(['user-agent'])['user-agent'] || ''
    : '';

  /**
   * 获取请求头
   */
  function getRequestHeaders() {
    if (import.meta.client) {
      return {};
    }

    return { 'user-agent': ssrUserAgent };
  }

  /**
   * 获取 User Agent
   * @returns User Agent 字符串
   */
  function getUserAgent(): string {
    if (import.meta.client) {
      return window.navigator.userAgent;
    }

    if (ssrUserAgent) {
      return ssrUserAgent;
    }

    const headers = nuxtApp.ssrContext?.event?.node?.req?.headers || {};
    return headers['user-agent'] || '';
  }

  function resolveIsMobile() {
    const viewportWidth = import.meta.client
      ? window.innerWidth || document.documentElement.clientWidth
      : undefined;
    return resolveIsMobileLayout({
      userAgent: getUserAgent(),
      viewportWidth,
    });
  }

  /**
   * 是否为移动端（不从 SSR payload 覆盖，避免 CF 缺 UA 时手机端一直走 PC 布局）
   */
  const isMobile = skipHydrate(ref(resolveIsMobile()));

  /**
   * 是否为 iframe
   */
  const isIframe = skipHydrate(
    ref(import.meta.client ? window.parent !== window : false),
  );

  function syncStoreState() {
    isMobile.value = resolveIsMobile();
    isIframe.value = import.meta.client ? window.parent !== window : false;
  }

  function syncHtmlClass() {
    if (!import.meta.client) {
      return;
    }

    document.documentElement.classList.toggle('g-mobile', isMobile.value);
  }

  function initStore() {
    syncStoreState();
    syncHtmlClass();
  }

  try {
    initStore();
  } catch (e) {}

  return {
    getUserAgent,
    getRequestHeaders,
    isMobile,
    isIframe,
    initStore,
  };
});
