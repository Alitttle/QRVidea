import { getRequestHeader, setResponseHeader, setResponseStatus } from 'h3'

const VERIFY_PASSWORD_PATH = '/vod/video/verify-password'
const NO_CACHE_PREFIX = '/vod/video-no-cache/'

function isVodPlayerProxyPath(path: string) {
  return path === VERIFY_PASSWORD_PATH || path.startsWith(NO_CACHE_PREFIX)
}

/**
 * 本地观看页常用 127.0.0.1，播放器 apiDomain 配的是 localhost。
 * 这两条路由由 Nuxt 自己处理，不经过带 CORS 的 Node 代理，跨域预检会被浏览器丢掉。
 */
export default defineEventHandler((event) => {
  const path = (event.path || '').split('?')[0]
  if (!isVodPlayerProxyPath(path)) {
    return
  }

  const origin = getRequestHeader(event, 'origin')
  if (origin) {
    setResponseHeader(event, 'Access-Control-Allow-Origin', origin)
    setResponseHeader(event, 'Vary', 'Origin')
    setResponseHeader(event, 'Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    setResponseHeader(
      event,
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, x-auth-token',
    )
  }

  if (event.method === 'OPTIONS') {
    setResponseStatus(event, 204)
    return ''
  }
})
