(function () {
  'use strict';
  const tokenKey = 'x-auth-token';

  function authCookieDomain() {
    const runtime = window.__VOD_PRIVATE__;
    const raw = runtime && runtime.authCookieDomain;
    if (typeof raw !== 'string') return '';
    const domain = raw.trim().toLowerCase().replace(/^\.+/, '');
    if (
      !domain ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(
        domain
      )
    ) {
      return '';
    }
    const host = window.location.hostname.toLowerCase();
    return host === domain || host.endsWith(`.${domain}`) ? domain : '';
  }

  function authCookieSameSite() {
    const runtime = window.__VOD_PRIVATE__;
    const value = runtime && runtime.authCookieSameSite;
    return value === 'Strict' || value === 'None' ? value : 'Lax';
  }

  // Local previews share the LAN deployment's runtime config. Keep the
  // configured ports, but point every service at the host the user opened.
  function normalizeLocalRuntimeHost() {
    const runtime = window.__VOD_PRIVATE__;
    if (
      !runtime ||
      typeof runtime !== 'object' ||
      !['127.0.0.1', 'localhost', '::1'].includes(window.location.hostname)
    ) {
      return;
    }
    [
      'apiHost',
      'playerScriptUrl',
      'watchDomain',
      'adminDomain',
      'vodHlsDomain',
      'rustfsPublicEndpoint'
    ].forEach(function (key) {
      const value = runtime[key];
      if (typeof value !== 'string' || !value.trim()) return;
      try {
        const url = new URL(value);
        url.protocol = window.location.protocol;
        url.hostname = window.location.hostname;
        runtime[key] = url.toString().replace(/\/$/, '');
      } catch {
        // Leave malformed or relative runtime values untouched.
      }
    });
  }

  normalizeLocalRuntimeHost();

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
  function issuedAt(token) {
    const encoded = String(token || '').split('.')[1];
    if (!encoded) return 0;
    try {
      const normalized = encoded
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil(encoded.length / 4) * 4, '=');
      const payload = JSON.parse(
        new TextDecoder().decode(
          Uint8Array.from(atob(normalized), (char) => char.charCodeAt(0))
        )
      );
      return Number.isFinite(Number(payload?.iat))
        ? Number(payload.iat) * 1000
        : 0;
    } catch {
      return 0;
    }
  }
  function expiresAt(token) {
    const encoded = String(token || '').split('.')[1];
    if (!encoded) return 0;
    try {
      const normalized = encoded
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil(encoded.length / 4) * 4, '=');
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
  function clearCookie(name) {
    const sameSite = authCookieSameSite();
    const secure =
      window.location.protocol === 'https:' || sameSite === 'None'
        ? '; Secure'
        : '';
    const value = `${encodeURIComponent(
      name
    )}=; Path=/; SameSite=${sameSite}; Max-Age=0${secure}`;
    document.cookie = value;
    const domain = authCookieDomain();
    if (domain) document.cookie = `${value}; Domain=${domain}`;
  }
  try {
    let localToken = localStorage.getItem(tokenKey) || '';
    let sharedToken = readCookie(tokenKey);
    if (
      localToken &&
      expiresAt(localToken) &&
      expiresAt(localToken) <= Date.now() + 5000
    ) {
      localStorage.removeItem(tokenKey);
      localToken = '';
    }
    if (
      sharedToken &&
      expiresAt(sharedToken) &&
      expiresAt(sharedToken) <= Date.now() + 5000
    ) {
      clearCookie(tokenKey);
      sharedToken = '';
    }
    if (
      sharedToken &&
      (window.location.hash.includes('from=site-a') ||
        !localToken ||
        issuedAt(sharedToken) > issuedAt(localToken))
    ) {
      localStorage.setItem(tokenKey, sharedToken);
    }
  } catch {
    // Session synchronization remains available in the integration script.
  }
  const solutionRouteClasses = {
    '/solutions/trial': 'qrveo-solution-trial',
    '/solutions/plans': 'qrveo-solution-plans',
    '/solutions/cases': 'qrveo-solution-cases'
  };
  function syncSolutionRouteClass() {
    const path = String(window.location.hash || '')
      .replace(/^#/, '')
      .split('?')[0]
      .replace(/\/$/, '');
    const root = document.documentElement;
    Object.values(solutionRouteClasses).forEach((className) => {
      root.classList.remove(className);
    });
    const activeClass = solutionRouteClasses[path];
    if (activeClass) root.classList.add(activeClass);
  }
  syncSolutionRouteClass();
  window.addEventListener('hashchange', syncSolutionRouteClass);
  if (!/[?&]from=site-a(?:&|$)/.test(window.location.hash)) {
    return;
  }
  const root = document.documentElement;
  root.classList.add('qrveo-entry-booting');
  const style = document.createElement('style');
  style.textContent =
    'html.qrveo-entry-booting .app-container > .app-header{visibility:hidden!important;opacity:0!important}';
  document.head.appendChild(style);
  window.setTimeout(function () {
    root.classList.remove('qrveo-entry-booting');
  }, 3000);
})();
