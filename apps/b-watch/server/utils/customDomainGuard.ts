import { createError, sendRedirect, type H3Event } from 'h3'
import { resolveCustomPageResourceId } from './customPageResourceId'
import { isPlatformDefaultHost } from './platformWatchConfig'
import { resolveRequestHost } from './resolveRequestHost'
import { withWatchBase } from '../../utils/watch-base'

export { resolveRequestHost }

export type AssertAccessPageType = 'column' | 'custom_page' | 'video' | 'album'

function resolveFetchStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') {
    return undefined
  }
  const err = error as {
    statusCode?: number
    status?: number
    response?: { status?: number }
  }
  return err.statusCode ?? err.status ?? err.response?.status
}

/**
 * 自定义域访问时调用 Node POST /watch-resolver/assert-access。
 * 平台默认 host 直接放行。
 */
export async function assertAccess(options: {
  event: H3Event
  pageType: AssertAccessPageType
  resourceId: string
  host?: string
}): Promise<void> {
  const host = options.host || resolveRequestHost(options.event)
  if (isPlatformDefaultHost(host)) {
    return
  }

  const trimmedResourceId = options.resourceId.trim()
  if (!trimmedResourceId) {
    throw createError({ statusCode: 404, statusMessage: '资源不存在' })
  }

  const config = useRuntimeConfig()
  const apiBaseUrl = (
    import.meta.server
      ? String(config.serviceApiDomain || (config.public as { apiBaseUrl?: string }).apiBaseUrl || '')
      : String((config.public as { apiBaseUrl?: string }).apiBaseUrl || '')
  ).replace(/\/$/, '')
  if (!apiBaseUrl) {
    throw createError({ statusCode: 503, statusMessage: 'API base URL is not configured' })
  }

  try {
    await $fetch(`${apiBaseUrl}/watch-resolver/assert-access`, {
      method: 'POST',
      body: {
        host,
        pageType: options.pageType,
        resourceId: trimmedResourceId,
      },
    })
  } catch (error: unknown) {
    const statusCode = resolveFetchStatusCode(error)
    if (statusCode === 403) {
      await sendRedirect(options.event, withWatchBase('/forbidden', useRuntimeConfig(options.event).app.baseURL), 403)
      return
    }
    if (statusCode === 404) {
      throw createError({ statusCode: 404, statusMessage: '域名未生效' })
    }
    throw error
  }
}

/** 从 /column/{rid}/... 路径解析专栏 rid */
export function extractColumnRidFromPath(pathname: string): string {
  const match = pathname.match(/^\/column\/([^/]+)/)
  if (!match?.[1]) {
    return ''
  }
  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

/** custom-page 代理路径解析 assert-access 的 resourceId */
export function resolveCustomPageAssertResourceId(
  normalizedPath: string,
  queryString: string,
): string {
  const decodedSegments = normalizedPath
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment)
      } catch {
        return segment
      }
    })

  const pathname = `/custom-page/${decodedSegments.join('/')}`
  const fromUuid = resolveCustomPageResourceId(pathname, queryString)
  if (fromUuid) {
    return fromUuid
  }
  return decodedSegments[0] || ''
}
