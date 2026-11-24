/**
 * PQYO-22482: editor canvas footer follows account share-page footer config.
 * Run: timeout 20s node --test --test-timeout=10000 tests/share-page-footer-editor.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { registerHooks } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('resolveSharePageFooterForEditor matches watch-page rules', async () => {
  const hooks = registerHooks({ resolve(name, context, next) {
    if (name === '@/utils/vod-private-runtime') return { url: 'data:text/javascript,export const resolveOfficialSiteUrl = value => value;', shortCircuit: true };
    return next(name, context);
  } });
  const {
    resolveSharePageFooterForEditor,
    DEFAULT_SHARE_PAGE_FOOTER_CONTENT,
    DEFAULT_SHARE_PAGE_FOOTER_URL,
    buildSharePageFooterMarkup
  } = await import('../src/pages/custom-page/tools/share-page-footer.ts').finally(() => hooks.deregister());

  const free = resolveSharePageFooterForEditor({
    isFreePackageUser: 'Y',
    sharePageFooterEnabled: 'N',
    sharePageFooterContent: 'ignored',
    sharePageFooterUrl: 'https://ignored.example'
  });
  assert.equal(free.visible, true);
  assert.equal(free.content, DEFAULT_SHARE_PAGE_FOOTER_CONTENT);
  assert.equal(free.url, DEFAULT_SHARE_PAGE_FOOTER_URL);

  const hidden = resolveSharePageFooterForEditor({
    isFreePackageUser: 'N',
    sharePageFooterEnabled: 'N',
    sharePageFooterContent: '我的公司',
    sharePageFooterUrl: 'https://example.com'
  });
  assert.equal(hidden.visible, false);
  assert.equal(buildSharePageFooterMarkup(hidden), '');

  const custom = resolveSharePageFooterForEditor({
    isFreePackageUser: 'N',
    sharePageFooterEnabled: 'Y',
    sharePageFooterContent: 'Mi empresa',
    sharePageFooterUrl: 'https://example.com/es'
  });
  assert.equal(custom.visible, true);
  assert.equal(custom.content, 'Mi empresa');
  const html = buildSharePageFooterMarkup(custom);
  assert.match(html, /Mi empresa/);
  assert.match(html, /https:\/\/example.com\/es/);
  assert.doesNotMatch(html, /QRVidea 提供技术支持/);
});

test('build-full-html and canvas plugin consume share-page footer helper', () => {
  const buildSrc = readFileSync(
    join(root, 'src/pages/custom-page/tools/build-full-html.ts'),
    'utf8'
  );
  const rteSrc = readFileSync(
    join(root, 'src/pages/custom-page/plugins/rich-text-editor.ts'),
    'utf8'
  );
  assert.match(buildSrc, /buildSharePageFooterMarkup/);
  assert.match(rteSrc, /applySharePageFooterToCanvas/);
  assert.doesNotMatch(rteSrc, /BRAND_FOOTER_TEXT/);
});
