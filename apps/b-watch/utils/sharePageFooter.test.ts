import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildSharePageFooterHtml,
  replaceSharePageFooterInHtml,
  resolveColumnRidFromRoute,
  DEFAULT_SHARE_PAGE_FOOTER,
} from './sharePageFooter.ts'

test('Mexico default footer uses QRVidea not Cuplayer', () => {
  assert.equal(DEFAULT_SHARE_PAGE_FOOTER.visible, true)
  assert.equal(DEFAULT_SHARE_PAGE_FOOTER.content, 'Tecnología de QRVidea')
  assert.equal(DEFAULT_SHARE_PAGE_FOOTER.url, 'https://www.qrveo.com')
  assert.doesNotMatch(DEFAULT_SHARE_PAGE_FOOTER.content, /酷播/)
  assert.doesNotMatch(DEFAULT_SHARE_PAGE_FOOTER.url, /cuplayer\.com/)
})

test('buildSharePageFooterHtml returns empty string when footer hidden', () => {
  assert.equal(
    buildSharePageFooterHtml({ visible: false, content: '', url: '' }),
    ''
  )
})

test('buildSharePageFooterHtml escapes footer content and url', () => {
  const html = buildSharePageFooterHtml({
    visible: true,
    content: 'A&B',
    url: 'https://example.com?q=1&x=2',
  })

  assert.match(html, /A&amp;B/)
  assert.match(html, /href="https:\/\/example.com\?q=1&amp;x=2"/)
})

test('HTML that already contains a footer ends up with exactly one footer', () => {
  const html = [
    '<body><main>ok</main>',
    '<footer class="c-mobile-page-footer"><a href="https://www.qrveo.com" target="_blank" rel="noopener">技术支持：QRVidea二维码</a></footer>',
    '<footer class="c-mobile-page-footer"><a href="https://baidu.com" target="_blank" rel="noopener">这是自定义的页脚2</a></footer>',
    '</body>',
  ].join('\n')
  const next = replaceSharePageFooterInHtml(html, {
    visible: true,
    content: '这是自定义的页脚2',
    url: 'https://baidu.com',
  })

  assert.equal(next.match(/<footer\b/gi)?.length, 1)
  assert.match(next, /这是自定义的页脚2/)
  assert.match(next, /https:\/\/baidu\.com/)
  assert.doesNotMatch(next, /技术支持：QRVidea二维码/)
})

test('replaceSharePageFooterInHtml replaces existing footer block', () => {
  const html = '<body><main>ok</main><footer class="c-mobile-page-footer"><a href="https://www.cuplayer.com">old</a></footer></body>'
  const next = replaceSharePageFooterInHtml(html, {
    visible: true,
    content: '新公司',
    url: 'https://corp.example.com',
  })

  assert.match(next, /新公司/)
  assert.match(next, /https:\/\/corp\.example\.com/)
  assert.doesNotMatch(next, /old/)
})

test('replaceSharePageFooterInHtml removes footer when hidden', () => {
  const html = '<body><footer class="c-mobile-page-footer"><a href="#">old</a></footer></body>'
  const next = replaceSharePageFooterInHtml(html, {
    visible: false,
    content: '',
    url: '',
  })

  assert.doesNotMatch(next, /c-mobile-page-footer/)
})

test('resolveColumnRidFromRoute returns rid on column routes', () => {
  assert.equal(
    resolveColumnRidFromRoute('/column/abc123', { id: 'abc123' }),
    'abc123'
  )
  assert.equal(
    resolveColumnRidFromRoute('/column/abc123/play/v1', { id: 'abc123', vid: 'v1' }),
    'abc123'
  )
  assert.equal(
    resolveColumnRidFromRoute('/column/abc123', {}),
    'abc123'
  )
})

test('resolveColumnRidFromRoute returns empty on non-column routes', () => {
  assert.equal(resolveColumnRidFromRoute('/', {}), '')
  assert.equal(resolveColumnRidFromRoute('/auth/wechat', {}), '')
})

test('legacy platform footer is localized while customer text is preserved', () => {
  for (const content of ['技术支持：QRVeo二维码', 'Powered by QR Videa', 'Tecnología de QRVidea']) {
    assert.match(buildSharePageFooterHtml({ visible: true, content, url: 'https://www.qrveo.com' }), /Tecnología de QRVidea/)
  }
  assert.match(buildSharePageFooterHtml({ visible: true, content: 'Mi empresa', url: 'https://customer.example' }), /Mi empresa/)
})
