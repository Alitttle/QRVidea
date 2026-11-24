import { domainToASCII } from 'node:url'
import { isIP } from 'node:net'

/** 与 polyv-cuplayer-node domain-name.util 及 nuxt.config watchDomain 对齐 */
export const PLATFORM_DEFAULT_HOSTS = [
  'watch.52player.net',
  'pre-watch.52player.net',
  'watch.cuplayer.com',
  'test-watch.cuplayer.com',
  'test-m.kingswayvideo.com',
  'm.kingswayvideo.com',
  'test-mexico.kingswayvideo.com',
  // Mexico / Qrveo Cloudflare Pages + CNAME
  'qrveo-front-pre.pages.dev',
  'qrveo-front.pages.dev',
  'pre-v.qrveo.com',
  'v.qrveo.com',
  'videa.qrveo.com',
  'localhost',
  '127.0.0.1',
] as const

export function normalizeHost(host: string): string {
  const trimmed = host.trim().toLowerCase().replace(/\.$/, '')
  const withoutPort = trimmed.startsWith('[')
    ? trimmed.slice(1, trimmed.indexOf(']') > 0 ? trimmed.indexOf(']') : undefined)
    : trimmed.split(':')[0] || trimmed
  try {
    return domainToASCII(withoutPort) || withoutPort
  } catch {
    return withoutPort
  }
}

export function isPlatformDefaultHost(host: string): boolean {
  const normalizedHost = normalizeHost(host)
  const privateWatchDomain = process.env.DEPLOY_MODE === 'private' ? process.env.NUXT_PUBLIC_WATCH_DOMAIN : ''
  const configuredHost = privateWatchDomain ? normalizeHost(new URL(privateWatchDomain).hostname) : ''
  return (
    (Boolean(configuredHost) && normalizedHost === configuredHost) ||
    isIP(normalizedHost) > 0 ||
    PLATFORM_DEFAULT_HOSTS.includes(
      normalizedHost as (typeof PLATFORM_DEFAULT_HOSTS)[number],
    )
  )
}

export interface PlatformWatchRewriteConfig {
  watchBaseUrls: string[]
  playerWatchHosts: string[]
}

/**
 * 从 runtime config 收集需重写的平台观看域（不写死单一生产域）。
 */
export function getPlatformWatchRewriteConfig(options: {
  watchDomain?: string
  playerWatchDomain?: string
}): PlatformWatchRewriteConfig {
  const watchBaseUrls = new Set<string>()
  const playerWatchHosts = new Set<string>()

  for (const host of PLATFORM_DEFAULT_HOSTS) {
    if (host === 'localhost' || host === '127.0.0.1') {
      continue
    }
    watchBaseUrls.add(`https://${host}`)
    playerWatchHosts.add(host)
  }

  const watchDomain = (options.watchDomain || '').replace(/\/$/, '')
  if (watchDomain.startsWith('http')) {
    watchBaseUrls.add(watchDomain)
    try {
      playerWatchHosts.add(new URL(watchDomain).hostname)
    } catch {
      // ignore invalid URL
    }
  } else if (watchDomain) {
    watchBaseUrls.add(`https://${watchDomain}`)
    playerWatchHosts.add(watchDomain)
  }

  const playerWatchDomain = (options.playerWatchDomain || '').replace(/\/$/, '')
  if (playerWatchDomain) {
    playerWatchHosts.add(playerWatchDomain.replace(/^https?:\/\//, '').split('/')[0] || playerWatchDomain)
  }

  // 专辑 share 页历史上也可能出现在 go/share 域，内链换域时需一并识别
  playerWatchHosts.add('share.plvideo.cn')
  playerWatchHosts.add('go.plvideo.cn')

  return {
    watchBaseUrls: [...watchBaseUrls],
    playerWatchHosts: [...playerWatchHosts],
  }
}

/** 生产/预发点播 view 反代上游（plan §8.1.2.2） */
export const SHARE_VIDEO_UPSTREAM_PROD = 'https://share.plvideo.cn'

/** 专辑页固定反代上游，例如 share.plvideo.cn/album/index.html?albumId=... */
export const SHARE_ALBUM_UPSTREAM = SHARE_VIDEO_UPSTREAM_PROD

/** 测试环境点播 view 反代上游，与 NUXT_PUBLIC_PLAYER_WATCH_DOMAIN 默认一致 */
export const SHARE_VIDEO_UPSTREAM_TEST = 'https://develop-3-my.polyv.net'

/** 生产/预发点播 preview 反代上游（go.plvideo.cn） */
export const PREVIEW_VIDEO_UPSTREAM_PROD = 'https://go.plvideo.cn'

export function resolveShareVideoUpstreamOrigin(): string {
  const env = process.env.NUXT_BUILD_ENV
  if (env === 'static-prod' || env === 'static-pre') {
    return SHARE_VIDEO_UPSTREAM_PROD
  }
  return SHARE_VIDEO_UPSTREAM_TEST
}

/** preview 走 player watch 域，与默认分享链接 Host 一致 */
export function resolveShareVideoPreviewUpstreamOrigin(): string {
  const env = process.env.NUXT_BUILD_ENV
  if (env === 'static-prod' || env === 'static-pre') {
    return PREVIEW_VIDEO_UPSTREAM_PROD
  }
  return SHARE_VIDEO_UPSTREAM_TEST
}

/** 专辑 share 页始终走 share.plvideo.cn，与点播 view 测试上游区分。 */
export function resolveShareAlbumUpstreamOrigin(): string {
  return SHARE_ALBUM_UPSTREAM
}
