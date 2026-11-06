/**
 * 注入到低代码页的桥接脚本：
 * - 有 token 仅表示已登录，需请求接口确认是否已订阅
 * - 已知已订阅时不拦截点击（保留用户手势，便于视频/播放器触发）
 * - 仅在“明确未订阅”时拦截并跳转专栏页
 * - 订阅状态未知时先放行点击，同时异步更新缓存（避免首点失去用户手势）
 */
import { buildCustomPageBridgeScriptBody } from './customPageBridgeScript'

export function normalizeCustomPagePath(pathParam: string | string[] | undefined): string {
  if (Array.isArray(pathParam)) {
    return pathParam
      .filter(Boolean)
      .map((segment) => encodeURIComponent(segment))
      .join('/')
  }

  if (typeof pathParam === 'string' && pathParam.length > 0) {
    return pathParam
      .split('/')
      .filter(Boolean)
      .map((segment) => encodeURIComponent(segment))
      .join('/')
  }

  return ''
}

export function buildCustomPageBridgeScript(apiBaseUrl: string): string {
  return `<script>${buildCustomPageBridgeScriptBody(apiBaseUrl)}</script>`
}

export function injectBridgeScriptToHtml(html: string, script: string): string {
  const bodyCloseTagRegex = /<\/body>/i
  if (bodyCloseTagRegex.test(html)) {
    return html.replace(bodyCloseTagRegex, `${script}</body>`)
  }
  return `${html}${script}`
}

export const CUSTOM_PAGE_RESPONSIVE_STYLES = `
<style id="cp-published-responsive">
  html, body { max-width: 100%; overflow-x: hidden; }
  body { padding-left: clamp(12px, 2.4vw, 30px) !important; padding-right: clamp(12px, 2.4vw, 30px) !important; }
  body > .custom-page-preset-section { min-width: 0 !important; max-width: 100% !important; }
  body > .custom-page-preset-section * { min-width: 0; }
  body > .custom-page-preset-section img,
  body > .custom-page-preset-section video,
  body > .custom-page-preset-section iframe,
  body > .custom-page-preset-section canvas { max-width: 100% !important; }
  body > .custom-page-preset-section table,
  body > .custom-page-preset-section pre { max-width: 100%; overflow-x: auto; }
  @media (min-width: 900px) {
    body { padding-top: 30px !important; padding-bottom: 30px !important; }
    body > .custom-page-preset-section {
      width: min(100%, 960px);
      margin-left: auto !important;
      margin-right: auto !important;
    }
  }
  @media (max-width: 899px) {
    body { padding-top: 20px !important; padding-bottom: 20px !important; }
    body > .custom-page-preset-section { width: 100%; }
  }
  @media (max-width: 640px) {
    body { padding: 14px 10px 18px !important; }
    body > .custom-page-preset-section {
      margin-bottom: 16px !important;
      border-radius: 14px !important;
    }
    body > .custom-page-preset-section section { max-width: 100% !important; }
    body > .custom-page-preset-section [style*="font-size: 34px"],
    body > .custom-page-preset-section [style*="font-size:34px"] { font-size: 26px !important; line-height: 1.25 !important; }
    body > .custom-page-preset-section [style*="padding: 22px"],
    body > .custom-page-preset-section [style*="padding:22px"] { padding: 16px !important; }
    body > .custom-page-preset-section [style*="padding: 18px"],
    body > .custom-page-preset-section [style*="padding:18px"] { padding: 15px !important; }
    body > .custom-page-preset-section [style*="gap: 16px"],
    body > .custom-page-preset-section [style*="gap:16px"] { gap: 12px !important; }
  }
</style>`

export function injectResponsiveStylesToHtml(html: string): string {
  const headCloseTagRegex = /<\/head>/i
  if (headCloseTagRegex.test(html)) {
    return html.replace(
      headCloseTagRegex,
      `${CUSTOM_PAGE_RESPONSIVE_STYLES}</head>`
    )
  }
  return `${CUSTOM_PAGE_RESPONSIVE_STYLES}${html}`
}
