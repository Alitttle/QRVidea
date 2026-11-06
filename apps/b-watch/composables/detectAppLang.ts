export type Lang = 'zh-CN' | 'zh-TW' | 'en-US' | 'es-ES' | 'ko-KR' | 'ja-JP'

export const DEFAULT_APP_LANG: Lang = 'es-ES'

/** i18n 缺失 key 时的回退顺序：西班牙语 → 其它语种 */
export const APP_LANG_FALLBACK_ORDER: Lang[] = [
  'es-ES',
  'en-US',
  'zh-CN',
  'zh-TW',
  'ko-KR',
  'ja-JP'
]

export function detectLangFromLocale(locale?: string | null): Lang {
  const lang = (locale || '').toLowerCase()
  if (lang.startsWith('es')) return 'es-ES'
  if (lang.startsWith('en')) return 'en-US'
  if (lang.startsWith('ko')) return 'ko-KR'
  if (lang.startsWith('ja')) return 'ja-JP'
  if (
    lang.startsWith('zh-tw') ||
    lang.startsWith('zh-hk') ||
    lang.startsWith('zh-mo')
  ) {
    return 'zh-TW'
  }
  if (lang.startsWith('zh')) return 'zh-CN'
  return DEFAULT_APP_LANG
}

/** 开发态 SSR 里 `req.headers` 可能是空对象，语言仍在 `rawHeaders`。 */
export function readAcceptLanguageHeader(
  headers?: Record<string, string | string[] | undefined> | null,
  rawHeaders?: string[] | null
): string | undefined {
  const value = headers?.['accept-language']
  if (typeof value === 'string' && value) return value
  if (Array.isArray(value) && value[0]) return value[0]
  if (!rawHeaders) return undefined
  for (let i = 0; i < rawHeaders.length - 1; i += 2) {
    if (rawHeaders[i]?.toLowerCase() === 'accept-language') return rawHeaders[i + 1]
  }
  return undefined
}

/** 取 Accept-Language 里优先级最高的一项，和服务端首屏、浏览器语言对齐。 */
export function detectLangFromAcceptLanguage(header?: string | null): Lang {
  if (!header) return DEFAULT_APP_LANG
  const tags = header
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';')
      const qParam = params.find((item) => item.trim().toLowerCase().startsWith('q='))
      const q = qParam ? Number(qParam.trim().slice(2)) : 1
      return { tag: tag?.trim() || '', q: Number.isFinite(q) ? q : 0 }
    })
    .filter((item) => item.tag && item.tag !== '*')
    .sort((a, b) => b.q - a.q)
  return detectLangFromLocale(tags[0]?.tag)
}
