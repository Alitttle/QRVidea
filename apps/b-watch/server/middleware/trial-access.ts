import { createError, defineEventHandler, getRequestURL, setResponseHeader } from 'h3'
import { withoutWatchBase } from '../../utils/watch-base'
import { resolveRequestHost } from '../utils/resolveRequestHost'
import { resolveCustomPageResourceId } from '../utils/customPageResourceId'

/** Count HTML entries, not player metadata, assets, redirects or range requests. */
export default defineEventHandler(async event => {
  if (event.method !== 'GET') return
  const config = useRuntimeConfig(event)
  const url = getRequestURL(event)
  const path = withoutWatchBase(url.pathname, config.app.baseURL)
  let pageType = ''
  let resourceId = ''
  const match = path.match(/^\/(videos|material|column)\/([^/]+)(?:\/.*)?$/)
  if (match) {
    pageType = match[1] === 'videos' ? 'video' : match[1]
    resourceId = decodeURIComponent(match[2])
  } else if (path === '/album/index.html') {
    pageType = 'album'; resourceId = url.searchParams.get('albumId') || ''
  } else if (path.startsWith('/custom-page/') && (/\.html?$/.test(path) || !path.split('/').pop()?.includes('.'))) {
    pageType = 'custom_page'; resourceId = resolveCustomPageResourceId(path, url.search)
  }
  if (!pageType || !resourceId) return
  const api = String(config.serviceApiDomain || config.public.apiBaseUrl || '').replace(/\/$/, '')
  if (!api) throw createError({ statusCode: 503, statusMessage: 'Service unavailable' })
  try {
    await $fetch(`${api}/watch-resolver/scan`, { method: 'POST', body: { host: resolveRequestHost(event), pageType, resourceId } })
  } catch (error: unknown) {
    const status = (error as { response?: { status?: number } }).response?.status
    throw createError({ statusCode: status === 403 ? 403 : 503, statusMessage: status === 403 ? 'Contenido no disponible. Contacta al propietario.' : 'Servicio no disponible.' })
  }
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
})
