import type { H3Event } from "h3";
import { getRequestHeader, getRequestURL } from "h3";
import { X_KINGSWAY_PROXY_ORIGINAL_HOST } from "~/hooks/use-request-api/custom-host";

export function resolveHostname(event: H3Event) {
  const url = getRequestURL(event);
  const hostHeader =
    getRequestHeader(event, X_KINGSWAY_PROXY_ORIGINAL_HOST) ||
    getRequestHeader(event, "host") ||
    url.hostname;
  return hostHeader.split(":")[0];
}
