import { appendResponseHeader, createError, defineEventHandler, getQuery, getRequestHeaders, getRouterParam, setResponseHeader, setResponseStatus } from 'h3'
import {
  assertAccess,
  resolveCustomPageAssertResourceId,
  resolveRequestHost,
} from '../../utils/customDomainGuard'
import { isPlatformDefaultHost } from '../../utils/platformWatchConfig'
import { buildCustomPageBridgeScript, injectBridgeScriptToHtml, injectResponsiveStylesToHtml, normalizeCustomPagePath } from '../../utils/customPageProxy'
import { CUSTOM_PAGE_HTML_CACHE_CONTROL, isCustomPageHtmlDocument, shouldForwardCustomPageRequestHeader, shouldForwardCustomPageResponseHeader } from '../../utils/customPageHtmlCache'
import { getPlatformWatchRewriteConfig } from '../../utils/platformWatchConfig'
import { buildWatchDomainRewriteScript, injectScriptAfterBodyOpen } from '../../utils/watchDomainRewriteScript'
import { resolveCustomPageUserId, resolveCustomPageResourceId } from '../../utils/customPageResourceId'
import { fetchSharePageFooterForUser } from '../../utils/fetchSharePageFooter'
import { replaceSharePageFooterInHtml } from '../../../utils/sharePageFooter'
import { resolveCustomPageProxyOrigin } from '../../../utils/materialCdn'

function buildTargetUrl(origin: string, normalizedPath: string, query: URLSearchParams): string {
  const path = normalizedPath ? `/${normalizedPath}` : ''
  const queryString = query.toString()
  return `${origin}${path}${queryString ? `?${queryString}` : ''}`
}

export default defineEventHandler(async (event) => {
  const pathParam = getRouterParam(event, 'path')
  const normalizedPath = normalizeCustomPagePath(pathParam)

  if (!normalizedPath) {
    throw createError({ statusCode: 404, statusMessage: 'Custom page path is required' })
  }

  const host = resolveRequestHost(event)
  const query = new URLSearchParams(getQuery(event) as Record<string, string>)
  if (!isPlatformDefaultHost(host)) {
    const resourceId = resolveCustomPageAssertResourceId(normalizedPath, query.toString())
    if (!resourceId) {
      throw createError({ statusCode: 404, statusMessage: '资源不存在' })
    }
    await assertAccess({
      event,
      host,
      pageType: 'custom_page',
      resourceId,
    })
  }

  const config = useRuntimeConfig()
  const publicConfig = config.public as {
    apiBaseUrl?: string
    watchDomain?: string
    playerWatchDomain?: string
    materialCdnBase?: string
  }
  const runtimeMaterialCdnBase =
    process.env.NUXT_SERVICE_MATERIAL_CDN_BASE ||
    publicConfig.materialCdnBase
  const proxyOrigin = resolveCustomPageProxyOrigin({
    runtimeMaterialCdnBase,
    nuxtBuildEnv: process.env.NUXT_BUILD_ENV,
  })
  let targetUrl = buildTargetUrl(proxyOrigin.replace(/\/$/, ''), normalizedPath, query)
  const privateMedia = process.env.DEPLOY_MODE === 'private'
  if (privateMedia) {
    const id = resolveCustomPageResourceId(`/custom-page/${normalizedPath}`, query.toString())
    const api = String(config.serviceApiDomain || publicConfig.apiBaseUrl || '').replace(/\/$/, '')
    if (!id || !api) throw createError({ statusCode: 404, statusMessage: 'Página no disponible' })
    const grant = await $fetch<{ url: string }>(`${api}/media/custom-page/${encodeURIComponent(id)}`, { query: { path: decodeURIComponent(normalizedPath) } })
    const path = new URL(grant.url).pathname
    if (!path.startsWith('/backend-api/media/stream/')) throw createError({ statusCode: 502, statusMessage: 'Autorización no válida' })
    targetUrl = `${api}${path.slice('/backend-api'.length)}`
  }

  const htmlDocument = isCustomPageHtmlDocument(normalizedPath)
  const requestHeaders = getRequestHeaders(event)
  const forwardHeaders: Record<string, string> = {}
  for (const [name, value] of Object.entries(requestHeaders)) {
    if (shouldForwardCustomPageRequestHeader(name, htmlDocument) && typeof value === 'string' && (!privateMedia || !['cookie', 'authorization', 'x-auth-token'].includes(name.toLowerCase()))) {
      forwardHeaders[name] = value
    }
  }

  const response = await fetch(targetUrl, {
    method: event.method,
    headers: forwardHeaders,
  })

  setResponseStatus(event, response.status)

  response.headers.forEach((value, key) => {
    if (shouldForwardCustomPageResponseHeader(key, htmlDocument)) {
      appendResponseHeader(event, key, value)
    }
  })
  if (htmlDocument) {
    setResponseHeader(event, 'cache-control', CUSTOM_PAGE_HTML_CACHE_CONTROL)
  }

  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('text/html')) {
    const buffer = await response.arrayBuffer()
    return Buffer.from(buffer)
  }

  const html = await response.text()
  const apiBaseUrl = publicConfig.apiBaseUrl || ''
  const ownerUserId = resolveCustomPageUserId(`/custom-page/${normalizedPath}`)
  const sharePageFooter = ownerUserId
    ? await fetchSharePageFooterForUser(apiBaseUrl, ownerUserId)
    : null
  const htmlWithFooter = sharePageFooter
    ? replaceSharePageFooterInHtml(html, sharePageFooter)
    : html
  let injectedHtml = injectBridgeScriptToHtml(htmlWithFooter, buildCustomPageBridgeScript(apiBaseUrl))
  injectedHtml = injectResponsiveStylesToHtml(injectedHtml)

  if (!isPlatformDefaultHost(host)) {
    const rewriteScript = buildWatchDomainRewriteScript({
      currentHost: host,
      platformConfig: getPlatformWatchRewriteConfig({
        watchDomain: publicConfig.watchDomain,
        playerWatchDomain: publicConfig.playerWatchDomain,
      }),
    })
    injectedHtml = injectScriptAfterBodyOpen(injectedHtml, rewriteScript)
  }

  return injectedHtml
})
