import { getRequestHeader, type H3Event } from 'h3'
import { normalizeHost } from './platformWatchConfig'

/** nginx/EO 回源：proxy_set_header REQUEST_HOST $host；本地直连时回退 Host */
export function resolveRequestHost(event: H3Event): string {
  const requestHost = getRequestHeader(event, 'request_host')?.split(',')[0]?.trim()
  if (requestHost) {
    return normalizeHost(requestHost)
  }
  const forwarded = getRequestHeader(event, 'x-forwarded-host')?.split(',')[0]?.trim()
  const rawHost = forwarded || getRequestHeader(event, 'host') || ''
  return normalizeHost(rawHost)
}
