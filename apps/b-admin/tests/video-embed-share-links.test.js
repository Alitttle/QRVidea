import assert from 'node:assert/strict';
import test from 'node:test';

function getVideoId(videoId) {
  if (!videoId) return '';
  if (videoId.includes('_')) return videoId;
  return `${videoId}_${videoId.charAt(0)}`;
}

function getEnabledCustomDomainAlias(current) {
  if (current?.status === 'enabled' && current.aliasName) {
    return current.aliasName;
  }
  return null;
}

function getDefaultPlayerWatchHost(env) {
  return env.VITE_PLAYER_WATCH_DOMAIN || 'go.plvideo.cn';
}

function buildPreviewLink(videoId, current, env) {
  if (!videoId) return '';
  const vid = getVideoId(videoId);
  const alias = getEnabledCustomDomainAlias(current);
  if (alias) {
    return `https://${alias}/front/video/view?vid=${vid}`;
  }
  return `https://${getDefaultPlayerWatchHost(env)}/front/video/preview?vid=${vid}`;
}

function buildIframeSrc(videoId, current, env) {
  const alias = getEnabledCustomDomainAlias(current);
  const host = alias || getDefaultPlayerWatchHost(env);
  const path = alias ? 'view' : 'preview';
  return `//${host}/front/video/${path}?vid=${videoId}`;
}

test('preview link uses default host when custom domain is disabled', () => {
  assert.equal(
    buildPreviewLink('abc123', null, {
      VITE_PLAYER_WATCH_DOMAIN: 'ge.plvideo.cn'
    }),
    'https://ge.plvideo.cn/front/video/preview?vid=abc123_a'
  );
});

test('preview link uses custom domain view path when enabled', () => {
  assert.equal(
    buildPreviewLink(
      'v792d4761818363128f06ddf226637af_v',
      { status: 'enabled', aliasName: 'video.example.com' },
      { VITE_PLAYER_WATCH_DOMAIN: 'ge.plvideo.cn' }
    ),
    'https://video.example.com/front/video/view?vid=v792d4761818363128f06ddf226637af_v'
  );
});

test('iframe src uses default preview path when custom domain is disabled', () => {
  assert.equal(
    buildIframeSrc('vid1', null, { VITE_PLAYER_WATCH_DOMAIN: 'ge.plvideo.cn' }),
    '//ge.plvideo.cn/front/video/preview?vid=vid1'
  );
});

test('iframe src uses custom domain view path when enabled', () => {
  assert.equal(
    buildIframeSrc(
      'vid1',
      { status: 'enabled', aliasName: 'video.example.com' },
      { VITE_PLAYER_WATCH_DOMAIN: 'ge.plvideo.cn' }
    ),
    '//video.example.com/front/video/view?vid=vid1'
  );
});
