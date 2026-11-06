import assert from 'assert';
import { resolveLoggerFilePrefix } from '../src/constants';
import { applyCallbackBaseUrl } from '../src/config/index';
import { isCallbackHttpSuccess } from '../src/startPushVideo';

describe('resolveLoggerFilePrefix', () => {
  it('uses jobName when present and keeps it short', () => {
    const prefix = resolveLoggerFilePrefix({
      jobName: 'cuplayer-encoder-n348b4f409781ed3b8f40f5f5c9d6d5f-202-360',
      id: 'n348b4f409781ed3b8f40f5f5c9d6d5f',
    });
    assert.strictEqual(
      prefix,
      'cuplayer-encoder-n348b4f409781ed3b8f40f5f5c9d6d5f-202-360',
    );
    assert.ok(prefix.length < 200);
  });

  it('does not use full presigned URL as prefix', () => {
    const prefix = resolveLoggerFilePrefix({
      id: 'n348b4f409781ed3b8f40f5f5c9d6d5f',
    });
    assert.ok(!prefix.includes('X-Amz'));
    assert.ok(!prefix.includes('?'));
    assert.ok(prefix.length < 200);
  });

  it('uses merge prefix when projectId is set', () => {
    const prefix = resolveLoggerFilePrefix({
      projectId: 'proj-1',
      now: new Date('2026-07-14T06:00:00.000Z'),
    });
    assert.ok(prefix.startsWith('global-vod-encoder-merge-proj-1_'));
  });
});

describe('applyCallbackBaseUrl', () => {
  const base = {
    callbackUrl: 'https://api.cuplayer.com/vod/encoder/encode-video-callback',
    progressUrl: 'https://api.cuplayer.com/vod/encoder/encode-progress',
    failUrl: 'https://api.cuplayer.com/vod/encoder/encode-fail',
    spriteDoneUrl: 'https://api.cuplayer.com/vod/encoder/sprite-done',
    mergeVideoDoneUrl: '',
    mergeVideoFailUrl: '',
  };

  it('returns base when CALLBACK_BASE_URL empty', () => {
    assert.deepStrictEqual(applyCallbackBaseUrl(base, ''), base);
    assert.deepStrictEqual(applyCallbackBaseUrl(base, undefined), base);
  });

  it('rewrites encoder callback URLs for private deploy', () => {
    const next = applyCallbackBaseUrl(base, 'http://api:3000/');
    assert.strictEqual(
      next.callbackUrl,
      'http://api:3000/vod/encoder/encode-video-callback',
    );
    assert.strictEqual(
      next.progressUrl,
      'http://api:3000/vod/encoder/encode-progress',
    );
    assert.strictEqual(next.failUrl, 'http://api:3000/vod/encoder/encode-fail');
    assert.strictEqual(
      next.spriteDoneUrl,
      'http://api:3000/vod/encoder/sprite-done',
    );
  });
});

describe('isCallbackHttpSuccess', () => {
  it('accepts 200 and Nest 201', () => {
    assert.strictEqual(isCallbackHttpSuccess(200), true);
    assert.strictEqual(isCallbackHttpSuccess(201), true);
  });

  it('rejects non-2xx', () => {
    assert.strictEqual(isCallbackHttpSuccess(404), false);
    assert.strictEqual(isCallbackHttpSuccess(500), false);
  });
});
