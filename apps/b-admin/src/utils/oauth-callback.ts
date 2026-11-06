import { persistAuthToken } from './auth-session';

type GoogleOAuthCallback = {
  token: string;
  isNew: boolean;
};

function deleteCallbackParams(params: URLSearchParams): void {
  params.delete('token');
  params.delete('isNew');
}

/** Current page URL without stale OAuth callback parameters. */
export function buildGoogleRedirectUrl(
  locationLike: Pick<Location, 'href'> | undefined = typeof window !==
  'undefined'
    ? window.location
    : undefined
): string {
  if (!locationLike) {
    return '';
  }
  const url = new URL(locationLike.href);
  deleteCallbackParams(url.searchParams);
  const hashQueryIndex = url.hash.indexOf('?');
  if (hashQueryIndex >= 0) {
    const route = url.hash.slice(0, hashQueryIndex);
    const hashQuery = new URLSearchParams(url.hash.slice(hashQueryIndex + 1));
    deleteCallbackParams(hashQuery);
    const remaining = hashQuery.toString();
    url.hash = remaining ? `${route}?${remaining}` : route;
  }
  return url.toString();
}

/**
 * Persists the token returned by the OAuth callback, then removes it from the
 * address bar so refreshing the page cannot replay a stale token.
 */
export function consumeGoogleOAuthCallback(
  locationLike: Pick<Location, 'href' | 'search' | 'hash'> | undefined =
    typeof window !== 'undefined' ? window.location : undefined,
  storage: Pick<Storage, 'setItem'> | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined,
  historyLike: Pick<History, 'replaceState' | 'state'> | undefined =
    typeof window !== 'undefined' ? window.history : undefined
): GoogleOAuthCallback | null {
  if (!locationLike || !storage) {
    return null;
  }

  const url = new URL(locationLike.href);
  const search = new URLSearchParams(locationLike.search);
  let token = search.get('token')?.trim() || '';
  let isNew = search.get('isNew') === 'true';

  const hashQueryIndex = locationLike.hash.indexOf('?');
  if (hashQueryIndex >= 0) {
    const hashQuery = new URLSearchParams(
      locationLike.hash.slice(hashQueryIndex + 1)
    );
    token = token || hashQuery.get('token')?.trim() || '';
    isNew = isNew || hashQuery.get('isNew') === 'true';
    deleteCallbackParams(hashQuery);
    const route = locationLike.hash.slice(0, hashQueryIndex);
    const remaining = hashQuery.toString();
    url.hash = remaining ? `${route}?${remaining}` : route;
  }

  if (!token) {
    return null;
  }

  deleteCallbackParams(search);
  url.search = search.toString();
  persistAuthToken(token);
  historyLike?.replaceState(
    historyLike.state,
    '',
    `${url.pathname}${url.search}${url.hash}`
  );

  return { token, isNew };
}
