export interface SharePageFooterView {
  visible: boolean
  content: string
  url: string
}

export const DEFAULT_SHARE_PAGE_FOOTER: SharePageFooterView = {
  visible: true,
  content: 'Tecnología de QRVidea',
  url: 'https://www.qrveo.com',
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function buildSharePageFooterHtml(footer: SharePageFooterView): string {
  if (!footer.visible) {
    return ''
  }
  const legacy = /^(?:技术支持[：:]?\s*|Tecnología de\s*|Powered by\s*)?(?:QR\s?Videa|QRVeo|QRveo|QRvideo)(?:二维码|提供技术支持)?$/i
  const content = escapeHtmlAttr(legacy.test(footer.content.trim()) ? DEFAULT_SHARE_PAGE_FOOTER.content : footer.content)
  const url = escapeHtmlAttr(footer.url)
  return `<footer class="c-mobile-page-footer"><a href="${url}" target="_blank" rel="noopener">${content}</a></footer>`
}

const SHARE_PAGE_FOOTER_PATTERN = /<footer class="c-mobile-page-footer"[\s\S]*?<\/footer>/gi

function sharePageFooterPattern(): RegExp {
  return new RegExp(SHARE_PAGE_FOOTER_PATTERN.source, 'gi')
}

function insertSharePageFooter(html: string, footerHtml: string): string {
  const bodyCloseTagRegex = /<\/body>/i
  if (bodyCloseTagRegex.test(html)) {
    return html.replace(bodyCloseTagRegex, `${footerHtml}</body>`)
  }
  return `${html}${footerHtml}`
}

export function replaceSharePageFooterInHtml(
  html: string,
  footer: SharePageFooterView
): string {
  const nextFooter = buildSharePageFooterHtml(footer)
  const hadFooter = sharePageFooterPattern().test(html)

  if (hadFooter) {
    const stripped = html.replace(sharePageFooterPattern(), '')
    if (!nextFooter) {
      return stripped
    }
    return insertSharePageFooter(stripped, nextFooter)
  }

  if (!nextFooter) {
    return html
  }

  return insertSharePageFooter(html, nextFooter)
}

/** 从路由解析专栏 rid（/column/:id 及其子路由） */
export function resolveColumnRidFromRoute(path: string, params: Record<string, unknown>): string {
  if (!path.startsWith('/column/')) {
    return ''
  }
  const id = params.id
  if (typeof id === 'string' && id.trim()) {
    return id.trim()
  }
  // app.vue 等根组件 setup 中 route.params.id 可能尚未注入，从 path 回退解析
  const match = path.match(/^\/column\/([^/]+)/)
  return match?.[1]?.trim() || ''
}
