export const OFFICIAL_LOGIN_STORAGE_KEY = 'cuplayer-official-login-return';

export type OfficialLoginQuery = {
  from: string | null;
  returnUrl: string | null;
};

export type OfficialAuthCookie = {
  name: 'x-auth-token';
  value: string;
  domain?: string;
  path: '/';
  secure: true;
  sameSite: 'Lax';
  httpOnly: false;
};

export type OfficialLoginDecision = {
  externalRedirect: string | null;
  cookie: OfficialAuthCookie | null;
};

type QueryStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

const NONE: OfficialLoginDecision = { externalRedirect: null, cookie: null };

function emptyQuery(): OfficialLoginQuery {
  return { from: null, returnUrl: null };
}

function consoleHostname(consoleOrigin: string): string {
  try {
    return new URL(consoleOrigin).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function isLocalConsole(consoleOrigin: string): boolean {
  const host = consoleHostname(consoleOrigin);
  return host === 'localhost' || host === '127.0.0.1';
}

function normalizeAuthCookieDomain(value: string | undefined): string {
  const domain = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^\.+/, '');
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(
    domain
  )
    ? domain
    : '';
}

function isAllowedReturnHost(
  hostname: string,
  consoleHost: string,
  authCookieDomain: string
): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.qrveo.com') ||
    (authCookieDomain &&
      (host === authCookieDomain ||
        host.endsWith(`.${authCookieDomain}`)))
  ) {
    return true;
  }
  // 私有化官网和控制台在同一主机、不同端口，主机名不是 qrveo.com
  return Boolean(consoleHost) && host === consoleHost;
}

function queryFromSearch(search: string): OfficialLoginQuery | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  if (!params.has('from') && !params.has('return')) return null;
  return {
    from: params.get('from'),
    returnUrl: params.get('return')
  };
}

function queryFromHash(hash: string): OfficialLoginQuery | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const qIndex = raw.indexOf('?');
  if (qIndex < 0) return null;
  return queryFromSearch(raw.slice(qIndex + 1));
}

export function resolveOfficialLoginParams(input: {
  hash: string;
  search: string;
  stored: { from: string | null; returnUrl: string | null } | null;
}): OfficialLoginQuery {
  const fromHash = queryFromHash(input.hash || '');
  if (fromHash) return fromHash;
  const fromSearch = queryFromSearch(input.search || '');
  if (fromSearch) return fromSearch;
  if (input.stored && (input.stored.from || input.stored.returnUrl)) {
    return {
      from: input.stored.from ?? null,
      returnUrl: input.stored.returnUrl ?? null
    };
  }
  return emptyQuery();
}

export function saveOfficialLoginQuery(
  storage: Pick<QueryStorage, 'setItem'>,
  query: OfficialLoginQuery
): void {
  storage.setItem(
    OFFICIAL_LOGIN_STORAGE_KEY,
    JSON.stringify({
      from: query.from,
      returnUrl: query.returnUrl
    })
  );
}

export function loadOfficialLoginQuery(
  storage: Pick<QueryStorage, 'getItem'>
): OfficialLoginQuery {
  const raw = storage.getItem(OFFICIAL_LOGIN_STORAGE_KEY);
  if (!raw) return emptyQuery();
  try {
    const parsed = JSON.parse(raw) as {
      from?: unknown;
      returnUrl?: unknown;
    } | null;
    if (!parsed || typeof parsed !== 'object') return emptyQuery();
    return {
      from: typeof parsed.from === 'string' ? parsed.from : null,
      returnUrl: typeof parsed.returnUrl === 'string' ? parsed.returnUrl : null
    };
  } catch {
    return emptyQuery();
  }
}

export function resolveOfficialLoginReturn(input: {
  from: string | null;
  returnUrl: string | null;
  consoleOrigin: string;
  token: string;
  authCookieDomain?: string;
}): OfficialLoginDecision {
  if (input.from !== 'official' || !input.token || !input.returnUrl) {
    return NONE;
  }
  let target: URL;
  let consoleUrl: URL;
  try {
    target = new URL(input.returnUrl);
    consoleUrl = new URL(input.consoleOrigin);
  } catch {
    return NONE;
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') return NONE;
  const configuredDomain = normalizeAuthCookieDomain(input.authCookieDomain);
  if (
    !isAllowedReturnHost(
      target.hostname,
      consoleUrl.hostname,
      configuredDomain
    )
  ) {
    return NONE;
  }
  if (target.origin === consoleUrl.origin) return NONE;

  const consoleHost = consoleUrl.hostname.toLowerCase();
  const localHttp =
    consoleUrl.protocol === 'http:' &&
    (consoleHost === 'localhost' || consoleHost === '127.0.0.1');
  const cookie: OfficialAuthCookie = {
    name: 'x-auth-token',
    value: input.token,
    path: '/',
    secure: consoleUrl.protocol === 'https:' || localHttp,
    sameSite: 'Lax',
    httpOnly: false
  };
  if (
    configuredDomain &&
    (consoleHost === configuredDomain ||
      consoleHost.endsWith(`.${configuredDomain}`))
  ) {
    cookie.domain = `.${configuredDomain}`;
  } else if (
    !isLocalConsole(input.consoleOrigin) &&
    consoleHost.endsWith('.qrveo.com')
  ) {
    cookie.domain = '.qrveo.com';
  }
  return {
    externalRedirect: input.returnUrl,
    cookie
  };
}
