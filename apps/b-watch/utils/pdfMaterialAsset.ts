/**
 * 学习资料 PDF 渲染的公共资产/加载工具（PQYO-23574 §6.1 拆分搬迁）。
 *
 * 从播放页原样搬出（加载链路语义不变）：CDN 基址解析、PDF 素材域名改写、
 * pdf.js SDK 懒加载（整包 disableRange 由调用方传参控制）。reader / preview 共用。
 */
import { resolveMaterialCdnBase } from '~/utils/materialCdn'

export const PDFJS_ASSET_PATH = '/system/uploadmaterial/20260429'

/** PDF 素材域名 → 观看站素材 CDN（内网/测试域名改写，跨域与鉴权口径与原实现一致） */
const PDF_MATERIAL_HOSTS = new Set([
  'cuplayer-material.oss-cn-shenzhen.aliyuncs.com',
  'cuplayer-material.oss-cn-shenzhen-internal.aliyuncs.com',
  'material.cuplayer.net',
  'test-material.cuplayer.net',
])

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- pdf.js 无官方 d.ts
let pdfjsLib: any = null

export function getMaterialCdnBase(options: {
  isClient: boolean
  runtimeMaterialCdnBase?: string
  hostname?: string
}): string {
  return resolveMaterialCdnBase({
    isClient: options.isClient,
    hostname: options.hostname ?? '',
    runtimeMaterialCdnBase: options.runtimeMaterialCdnBase,
    nuxtBuildEnv: process.env.NUXT_BUILD_ENV,
  })
}

export function getPdfJsCdn(materialCdnBase: string): string {
  return `${materialCdnBase}${PDFJS_ASSET_PATH}`
}

export function resolvePdfUrl(url: string | undefined, materialCdnBase: string): string {
  if (!url) return ''
  try {
    const parsed = new URL(
      url,
      import.meta.client ? window.location.origin : 'https://material.cuplayer.net',
    )
    if (!PDF_MATERIAL_HOSTS.has(parsed.host)) {
      return parsed.toString()
    }
    const targetOrigin = new URL(materialCdnBase)
    parsed.protocol = targetOrigin.protocol
    parsed.host = targetOrigin.host
    return parsed.toString()
  } catch {
    return url
  }
}

/** 懒加载 pdf.js SDK；重复调用复用同一实例 */
export async function ensurePdfJsLoaded(
  materialCdnBase: string,
  errorMessage = 'pdf.js 加载失败',
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- pdf.js 无官方 d.ts
): Promise<any> {
  if (!import.meta.client) return null
  if (pdfjsLib) return pdfjsLib
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- pdf.js 无官方 d.ts
  if ((window as any).pdfjsLib) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- pdf.js 无官方 d.ts
    pdfjsLib = (window as any).pdfjsLib
    return pdfjsLib
  }

  const cdn = getPdfJsCdn(materialCdnBase)
  await new Promise<void>((resolve, reject) => {
    const existingScript = document.querySelector(
      `script[src="${cdn}/pdf.min.js"]`,
    ) as HTMLScriptElement | null
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve())
      existingScript.addEventListener('error', () =>
        reject(new Error(errorMessage)),
      )
      return
    }
    const script = document.createElement('script')
    script.src = `${cdn}/pdf.min.js`
    script.onload = () => resolve()
    script.onerror = () => reject(new Error(errorMessage))
    document.head.appendChild(script)
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- pdf.js 无官方 d.ts
  pdfjsLib = (window as any).pdfjsLib
  if (pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `${cdn}/pdf.worker.min.js`
  }
  return pdfjsLib
}

/** 下载文件名清洗（与超级二维码 pdf.ts 内嵌脚本口径一致） */
export function sanitizePdfDownloadFilename(name: string): string {
  const base = (name || 'document').replace(/[/\\?*:|"<>\s]+/g, '_')
  return /\.pdf$/i.test(base) ? base : `${base}.pdf`
}
