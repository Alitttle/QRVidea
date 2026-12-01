(function () {
  'use strict';

  const runtime =
    window.__QRVEO_A_RUNTIME__ &&
    typeof window.__QRVEO_A_RUNTIME__ === 'object'
      ? window.__QRVEO_A_RUNTIME__
      : {};

  function runtimeOrigin(value, fallback) {
    if (typeof value !== 'string' || !value.trim()) return fallback;
    try {
      const url = new URL(value.trim());
      if (!['http:', 'https:'].includes(url.protocol)) return fallback;
      return url.toString().replace(/\/+$/, '');
    } catch {
      return fallback;
    }
  }

  function runtimeCookieDomain(value) {
    if (typeof value !== 'string') return '';
    const domain = value.trim().toLowerCase().replace(/^\.+/, '');
    if (
      !domain ||
      domain.length > 253 ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(
        domain
      )
    ) {
      return '';
    }
    const host = window.location.hostname.toLowerCase();
    if (host !== domain && !host.endsWith(`.${domain}`)) return '';
    return domain;
  }

  function runtimeSameSite(value) {
    return ['Lax', 'Strict', 'None'].includes(value) ? value : 'Lax';
  }

  const authCookieDomain = runtimeCookieDomain(runtime.authCookieDomain);
  const authCookieSameSite = runtimeSameSite(runtime.authCookieSameSite);
  const config = Object.freeze({
    adminOrigin: runtimeOrigin(runtime.adminOrigin, `${window.location.origin}/app`),
    apiOrigin: runtimeOrigin(runtime.apiOrigin, `${window.location.origin}/backend-api`),
    authCookieDomain,
    authCookieSameSite,
    dashboardHash: '#/secure/overview'
  });
  const tokenKey = 'x-auth-token';
  const trialClientKey = 'qrveo-trial-client-id';
  const adminLanguageBySite = Object.freeze({
    'es-MX': 'es_ES',
    en: 'en_US',
    'zh-CN': 'zh_CN',
    'zh-TW': 'zh_TW'
  });

  function currentAdminLanguage() {
    const siteLanguage =
      window.I18n && typeof window.I18n.locale === 'string'
        ? window.I18n.locale
        : '';
    return adminLanguageBySite[siteLanguage] || 'es_ES';
  }

  function adminUrl(path = '') {
    const normalizedPath = String(path).replace(/^\/+/, '');
    const url = new URL(
      normalizedPath
        ? `${config.adminOrigin}/${normalizedPath}`
        : `${config.adminOrigin}/`
    );
    url.searchParams.set('lang', currentAdminLanguage());
    return url;
  }

  function readCookie(name) {
    const prefix = `${encodeURIComponent(name)}=`;
    for (const part of document.cookie.split(';')) {
      const value = part.trim();
      if (value.startsWith(prefix)) {
        return decodeURIComponent(value.slice(prefix.length));
      }
    }
    return '';
  }

  function writeCookie(name, value, maxAge) {
    const secure =
      location.protocol === 'https:' || config.authCookieSameSite === 'None'
        ? '; Secure'
        : '';
    const domain = config.authCookieDomain
      ? `; Domain=${config.authCookieDomain}`
      : '';
    const cookieValue = `${encodeURIComponent(
      name
    )}=${encodeURIComponent(
      value
    )}; Path=/; SameSite=${config.authCookieSameSite}; Max-Age=${maxAge}${secure}${domain}`;
    if (maxAge === 0 && config.authCookieDomain) {
      document.cookie = cookieValue.slice(
        0,
        -`; Domain=${config.authCookieDomain}`.length
      );
    }
    document.cookie = cookieValue;
  }

  function tokenExpiresAt(token) {
    const encodedPayload = String(token || '').split('.')[1];
    if (!encodedPayload) return 0;
    try {
      const normalized = encodedPayload
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil(encodedPayload.length / 4) * 4, '=');
      const payload = JSON.parse(
        new TextDecoder().decode(
          Uint8Array.from(atob(normalized), (char) => char.charCodeAt(0))
        )
      );
      return Number.isFinite(Number(payload?.exp))
        ? Number(payload.exp) * 1000
        : 0;
    } catch {
      return 0;
    }
  }

  function tokenIsUsable(token) {
    if (!token) return false;
    const expiresAt = tokenExpiresAt(token);
    return !expiresAt || expiresAt > Date.now() + 5000;
  }

  function trialClientId() {
    let value = window.localStorage.getItem(trialClientKey) || '';
    if (!value) {
      value =
        window.crypto && typeof window.crypto.randomUUID === 'function'
          ? window.crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      window.localStorage.setItem(trialClientKey, value);
    }
    return value;
  }

  async function request(path, options = {}) {
    const sharedToken = readCookie(tokenKey);
    const omitAuth = options.omitAuth === true;
    const fetchOptions = { ...options };
    delete fetchOptions.omitAuth;
    const response = await fetch(`${config.apiOrigin}${path}`, {
      ...fetchOptions,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(sharedToken && !omitAuth ? { [tokenKey]: sharedToken } : {}),
        ...(options.headers || {})
      }
    });
    const payload = await response.json().catch(() => null);
    if (
      !response.ok ||
      !payload ||
      payload.success !== true ||
      ![0, 200].includes(Number(payload.statusCode))
    ) {
      const error = new Error(
        (payload && (payload.message || payload.error?.desc)) ||
          `登录服务返回错误 (${response.status})`
      );
      error.code = payload && payload.statusCode;
      throw error;
    }
    return payload.data || {};
  }

  function saveSession(token) {
    if (!token) {
      throw new Error('登录服务没有返回有效的登录凭证');
    }
    writeCookie(tokenKey, token, 4 * 60 * 60);
  }

  function enterBackend(token, options = {}) {
    saveSession(token);
    const routeQuery = options.trial
      ? '?from=site-a&trial=1'
      : '?from=site-a';
    window.location.assign(
      adminUrl(`${config.dashboardHash}${routeQuery}`).toString()
    );
  }

  function authModalUrl(intent) {
    const url = adminUrl();
    url.searchParams.set('from', 'site-a');
    url.searchParams.set('auth', intent);
    url.hash = '/';
    return url.toString();
  }

  function enterAuthModal(intent = 'login') {
    window.location.assign(authModalUrl(intent));
  }

  function hasSession() {
    const token = readCookie(tokenKey);
    if (token && !tokenIsUsable(token)) {
      writeCookie(tokenKey, '', 0);
      return false;
    }
    return Boolean(token);
  }

  function hasTrialSession() {
    const token = readCookie(tokenKey);
    if (!tokenIsUsable(token)) return false;
    const encodedPayload = token.split('.')[1];
    if (!encodedPayload) return false;
    try {
      const normalized = encodedPayload
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil(encodedPayload.length / 4) * 4, '=');
      const payload = JSON.parse(
        new TextDecoder().decode(
          Uint8Array.from(atob(normalized), (char) => char.charCodeAt(0))
        )
      );
      return payload?.isTrial === true;
    } catch {
      return false;
    }
  }

  function syncBackendLinks() {
    document.querySelectorAll('[data-backend-route]').forEach((link) => {
      const route = link.getAttribute('data-backend-route') || '';
      if (route) {
        link.href = adminUrl(route).toString();
      }
    });
    document.querySelectorAll('a[data-auth-entry]').forEach((link) => {
      link.href = authModalUrl(link.dataset.authEntry || 'login');
    });
  }

  function bindAuthEntryLinks() {
    document.querySelectorAll('[data-auth-entry]').forEach((entry) => {
      if (entry.dataset.authEntryBound === '1') return;
      entry.dataset.authEntryBound = '1';
      entry.addEventListener('click', (event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        enterAuthModal(entry.dataset.authEntry || 'login');
      });
    });
  }

  window.QRVEOBackend = Object.freeze({
    config,
    request,
    saveSession,
    adminUrl,
    enterBackend,
    enterAuthModal,
    hasSession,
    hasTrialSession,
    readCookie,
    trialClientId,
    syncBackendLinks,
    bindAuthEntryLinks
  });

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        syncBackendLinks();
        bindAuthEntryLinks();
      },
      { once: true }
    );
  } else {
    syncBackendLinks();
    bindAuthEntryLinks();
  }
  if (window.I18n && typeof window.I18n.subscribe === 'function') {
    window.I18n.subscribe(syncBackendLinks);
  }
})();
