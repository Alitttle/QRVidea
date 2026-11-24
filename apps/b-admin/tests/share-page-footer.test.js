import assert from 'node:assert/strict';
import test from 'node:test';

// 与 src/constants/brand.ts 中的自有品牌默认值保持一致
const DEFAULT_SHARE_PAGE_FOOTER = {
  visible: true,
  content: 'QRVidea二维码提供技术支持',
  url: 'https://www.qrveo.com'
};

function resolveSharePageFooterFromSetting(setting) {
  if (setting.isFreePackageUser === 'Y') {
    return { ...DEFAULT_SHARE_PAGE_FOOTER };
  }
  if (setting.sharePageFooterEnabled !== 'Y') {
    return { visible: false, content: '', url: '' };
  }
  return {
    visible: true,
    content:
      setting.sharePageFooterContent.trim() ||
      DEFAULT_SHARE_PAGE_FOOTER.content,
    url: setting.sharePageFooterUrl.trim() || DEFAULT_SHARE_PAGE_FOOTER.url
  };
}

function buildSharePageFooterHtml(footer) {
  if (!footer.visible) {
    return '';
  }
  return `<footer class="c-mobile-page-footer"><a href="${footer.url}" target="_blank" rel="noopener">${footer.content}</a></footer>`;
}

test('resolveSharePageFooterFromSetting keeps default footer for free users', () => {
  const footer = resolveSharePageFooterFromSetting({
    isFreePackageUser: 'Y',
    sharePageFooterEnabled: 'Y',
    sharePageFooterContent: '',
    sharePageFooterUrl: ''
  });

  assert.deepEqual(footer, DEFAULT_SHARE_PAGE_FOOTER);
});

test('resolveSharePageFooterFromSetting hides footer when paid user disabled it', () => {
  const footer = resolveSharePageFooterFromSetting({
    isFreePackageUser: 'N',
    sharePageFooterEnabled: 'N',
    sharePageFooterContent: '公司名',
    sharePageFooterUrl: 'https://corp.example.com'
  });

  assert.deepEqual(footer, { visible: false, content: '', url: '' });
});

test('buildSharePageFooterHtml renders custom footer', () => {
  const html = buildSharePageFooterHtml({
    visible: true,
    content: '我的公司',
    url: 'https://corp.example.com'
  });

  assert.match(html, /我的公司/);
  assert.match(html, /https:\/\/corp\.example\.com/);
});
