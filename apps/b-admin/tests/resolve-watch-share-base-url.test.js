import assert from 'node:assert/strict';
import test from 'node:test';

const FALLBACK_WATCH_BASE_URL = 'https://test-watch.cuplayer.com';

function getDefaultWatchBaseUrl(env) {
  return String(
    env.VITE_WATCH_DOMAIN || env.WATCH_DOMAIN || FALLBACK_WATCH_BASE_URL
  ).replace(/\/$/, '');
}

function buildColumnShareUrlFromCurrent(rid, current, env) {
  if (current?.status === 'enabled' && current.aliasName) {
    return `https://${current.aliasName}/column/${rid}`;
  }
  const base = getDefaultWatchBaseUrl(env);
  return `${base}/column/${rid}`;
}

test('falls back to default watch domain', () => {
  assert.equal(
    buildColumnShareUrlFromCurrent('rid1', null, {
      WATCH_DOMAIN: 'https://test-watch.cuplayer.com'
    }),
    'https://test-watch.cuplayer.com/column/rid1'
  );
});

test('falls back to built-in watch domain when env is missing', () => {
  assert.equal(
    buildColumnShareUrlFromCurrent('92e86814', null, {}),
    'https://test-watch.cuplayer.com/column/92e86814'
  );
});

test('uses enabled custom domain for column links', () => {
  assert.equal(
    buildColumnShareUrlFromCurrent(
      'rid123',
      { status: 'enabled', aliasName: 'video.example.com' },
      { WATCH_DOMAIN: 'https://test-watch.cuplayer.com' }
    ),
    'https://video.example.com/column/rid123'
  );
});

function buildAlbumShareUrlFromCurrent(albumId, current) {
  if (current?.status === 'enabled' && current.aliasName) {
    return `https://${current.aliasName}/album/index.html?albumId=${encodeURIComponent(albumId)}`;
  }
  return `https://go.plvideo.cn/album/index.html?albumId=${encodeURIComponent(albumId)}`;
}

test('uses enabled custom domain for album share links', () => {
  assert.equal(
    buildAlbumShareUrlFromCurrent('album-1', {
      status: 'enabled',
      aliasName: 'video.example.com'
    }),
    'https://video.example.com/album/index.html?albumId=album-1'
  );
});

test('falls back to go.plvideo.cn album url when custom domain is disabled', () => {
  assert.equal(
    buildAlbumShareUrlFromCurrent('5vjkxdoixtuleyo4aumlf', null),
    'https://go.plvideo.cn/album/index.html?albumId=5vjkxdoixtuleyo4aumlf'
  );
});

function rewriteWatchUrlToShareHost(url, current, env) {
  const trimmed = String(url).trim();
  if (!trimmed) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const base =
      current?.status === 'enabled' && current.aliasName
        ? `https://${String(current.aliasName).replace(/\/$/, '')}`
        : getDefaultWatchBaseUrl(env);
    return `${base.replace(/\/$/, '')}${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return trimmed;
  }
}

test('rewrites custom-page share url to enabled custom domain', () => {
  assert.equal(
    rewriteWatchUrlToShareHost(
      'https://test-watch.cuplayer.com/custom-page/u/page.html?a=1#top',
      { status: 'enabled', aliasName: 'video.example.com' },
      { WATCH_DOMAIN: 'https://test-watch.cuplayer.com' }
    ),
    'https://video.example.com/custom-page/u/page.html?a=1#top'
  );
});

test('keeps custom-page path when custom domain is disabled', () => {
  assert.equal(
    rewriteWatchUrlToShareHost(
      'https://cb.plvideo.cn/custom-page/u/page.html',
      null,
      { WATCH_DOMAIN: 'https://test-watch.cuplayer.com' }
    ),
    'https://test-watch.cuplayer.com/custom-page/u/page.html'
  );
});
