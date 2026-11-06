/**
 * Axios baseURL for watch-page API calls.
 * - Browser: NUXT_CLIENT_API_DOMAIN (empty = same-origin → Nitro proxy)
 * - SSR: NUXT_SERVICE_API_DOMAIN (e.g. http://api:3000) — relative URLs are invalid in Node
 */
export function resolveApiBaseURL(options: {
  isServer: boolean;
  clientApiDomain?: string;
  serviceApiDomain?: string;
}): string {
  const client = (options.clientApiDomain || '').trim();
  const service = (options.serviceApiDomain || '').trim();
  if (options.isServer) {
    return service || client;
  }
  return client;
}
