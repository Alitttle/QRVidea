export const MATERIAL_CDN_PROD = 'https://material.cuplayer.net'
export const MATERIAL_CDN_TEST = 'https://test-material.cuplayer.net'
/** QRVidea / Mexico 素材 CDN（与 wrangler NUXT_PUBLIC_MATERIAL_CDN_BASE 一致） */
export const MATERIAL_CDN_QRVEO = 'https://static.kingswayvideo.com'

/** 酷播正式/预发观看站：构建阶段若未注入 NUXT_BUILD_ENV，仍应走酷播正式素材域 */
const HOSTS_FORCE_PROD_MATERIAL = new Set([
  'watch.52player.net',
  'watch.cuplayer.com',
  'pre-watch.52player.net',
])

const HOSTS_QRVEO_MATERIAL = new Set(['v.qrveo.com', 'pre-v.qrveo.com'])

function normalizeHttpOrigin(value?: string): string | undefined {
  if (typeof value !== 'string' || !value.startsWith('http')) {
    return undefined
  }
  return value.replace(/\/$/, '')
}

/**
 * pdf.js 与 PDF 文件共用的素材 CDN 根地址。
 * 客户端在正式/预发观看域名上强制走对应素材域，避免构建与运行环境不一致。
 */
export function resolveMaterialCdnBase(options: {
  isClient: boolean
  hostname: string
  runtimeMaterialCdnBase?: string
  nuxtBuildEnv?: string
}): string {
  if (options.isClient && HOSTS_QRVEO_MATERIAL.has(options.hostname)) {
    const runtime = normalizeHttpOrigin(options.runtimeMaterialCdnBase)
    if (runtime && !runtime.includes('cuplayer.net')) {
      return runtime
    }
    return MATERIAL_CDN_QRVEO
  }
  if (options.isClient && HOSTS_FORCE_PROD_MATERIAL.has(options.hostname)) {
    return MATERIAL_CDN_PROD
  }
  const fromRuntime = normalizeHttpOrigin(options.runtimeMaterialCdnBase)
  if (fromRuntime) {
    return fromRuntime
  }
  const env = options.nuxtBuildEnv
  if (env === 'static-prod' || env === 'static-pre') {
    return MATERIAL_CDN_PROD
  }
  return MATERIAL_CDN_TEST
}

/** 图文 custom-page 反代源站：优先运行时素材域，避免 QRVidea 打到酷播 material 流量池 */
export function resolveCustomPageProxyOrigin(options: {
  runtimeMaterialCdnBase?: string
  nuxtBuildEnv?: string
}): string {
  const runtime = normalizeHttpOrigin(options.runtimeMaterialCdnBase)
  if (runtime && runtime !== MATERIAL_CDN_TEST) {
    return runtime
  }
  return options.nuxtBuildEnv === 'ksw-front-prod' ? MATERIAL_CDN_PROD : MATERIAL_CDN_QRVEO
}
