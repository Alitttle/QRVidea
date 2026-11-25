'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createHandler, configuration, validateJob } = require('../index');
const { signature, objectKey } = require('../lib/protocol');
const { signedRequest } = require('../lib/s3');
const { run } = require('../lib/process');
const env = {
  QRVIDEA_S3_ENDPOINT: 'https://storage.example.test',
  QRVIDEA_S3_ACCESS_KEY: 'fixture',
  QRVIDEA_S3_SECRET_KEY: 'fixture',
  QRVIDEA_S3_INPUT_BUCKET: 'vod-upload',
  QRVIDEA_S3_OUTPUT_BUCKET: 'vod-mp4',
  QRVIDEA_CALLBACK_BASE_URL: 'https://api.example.test',
  QRVIDEA_CALLBACK_SECRET: 'test-only-callback-key-32-characters',
};
const job = {
  jobId: 'job-1',
  owner: 'owner',
  videoId: 'video-1',
  duration: 2,
  source: { bucket: 'video', key: 'upload/source.mp4', bytes: 6 },
  variants: [
    { width: 320, height: 180, bitrate: 400, audioBitrate: 64, br: 1 },
  ],
};

test('signature is independent of object key order, but binds task and payload', () => {
  assert.equal(
    signature('key', '1', { a: 1, b: ['ñ', { c: true }] }),
    signature('key', '1', { b: ['ñ', { c: true }], a: 1 }),
  );
  assert.notEqual(signature('key', '1', job), signature('key', '2', job));
  assert.throws(() => objectKey('../private'));
  assert.throws(() => objectKey('x//y'));
});
test('rejects missing credentials, plaintext endpoints and invalid output ladders', () => {
  assert.throws(() => configuration({ ...env, QRVIDEA_S3_SECRET_KEY: '' }));
  assert.throws(() =>
    configuration({ ...env, QRVIDEA_CALLBACK_BASE_URL: 'http://127.0.0.1' }),
  );
  assert.throws(() =>
    validateJob({ ...job, variants: [...job.variants, ...job.variants] }),
  );
  assert.throws(() =>
    validateJob({ ...job, variants: [{ ...job.variants[0], width: 321 }] }),
  );
});
test('signs path-style S3 requests with encoded keys and a dated credential scope', () => {
  // https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-header-based-auth.html
  const result = signedRequest({
    endpointUrl: 'https://examplebucket.s3.amazonaws.com',
    region: 'us-east-1',
    accessKey: 'AKIAIOSFODNN7EXAMPLE',
    secretKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
    bucket: 'fixture',
    key: 'a b/ñ.mp4',
    method: 'GET',
    hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    now: new Date('2013-05-24T00:00:00Z'),
  });
  assert.equal(result.url.pathname, '/fixture/a%20b/%C3%B1.mp4');
  assert.match(
    result.headers.authorization,
    /20130524\/us-east-1\/s3\/aws4_request/,
  );
  assert.equal(result.headers['x-amz-date'], '20130524T000000Z');
});
test('duplicate invocation stops before storage access or FFmpeg', async () => {
  const handler = createHandler({
    env,
    callback: async () => ({ status: 'busy' }),
    storage: { download: () => assert.fail('duplicate downloaded') },
    run: () => assert.fail('duplicate encoded'),
  });
  assert.deepEqual(
    await handler({ jobId: job.jobId, dispatchId: 'dispatch-1' }),
    { jobId: job.jobId, status: 'busy' },
  );
});
test('preflight checks exact Layer paths without invoking storage or exposing credentials', async () => {
  const binaries = [];
  const handler = createHandler({
    env: { ...env, QRVIDEA_TEMP_DIR: os.tmpdir() },
    run: async (binary) => {
      binaries.push(binary);
      return 'ffmpeg test version\n';
    },
  });
  const result = await handler({ operation: 'preflight' });
  assert.equal(result.status, 'ready');
  assert.deepEqual(binaries, ['/opt/bin/ffmpeg', '/opt/bin/ffprobe']);
  assert.ok(result.tempFreeBytes > 0);
  assert.equal(JSON.stringify(result).includes(env.QRVIDEA_S3_SECRET_KEY), false);
});
async function fixture(failAt) {
  const tempDir = await fs.mkdtemp(
    path.join(os.tmpdir(), 'qrvidea-scf-fixture-'),
  );
  const calls = [],
    uploaded = [],
    commands = [];
  const handler = createHandler({
    env: { ...env, QRVIDEA_TEMP_DIR: tempDir },
    callback: async (body) => {
      calls.push(body);
      if (body.type === 'claim') return { status: 'claimed', job };
      if (failAt === 'callback' && body.type === 'complete')
        throw Error('HTTP_503');
      return { status: 'accepted' };
    },
    storage: {
      download: async (bucket, key, target) => {
        assert.equal(bucket, 'vod-upload');
        assert.equal(key, job.source.key);
        await fs.writeFile(target, 'source');
      },
      upload: async (bucket, key, file) => {
        if (failAt === 'upload') throw Error('HTTP_403');
        assert.equal(bucket, 'vod-mp4');
        assert.ok((await fs.stat(file)).size > 0);
        uploaded.push(key);
      },
    },
    run: async (binary, args) => {
      commands.push({ binary, args });
      if (binary.endsWith('ffprobe'))
        return JSON.stringify({
          format: { duration: 2 },
          streams: [{ codec_type: 'video' }],
        });
      if (failAt === 'ffmpeg') throw Error('MEDIA_PROCESS_FAILED');
      const output = args.at(-1);
      if (output.endsWith('index.m3u8')) {
        await fs.writeFile(
          output,
          '#EXTM3U\n#EXTINF:2,\nseg-00000.ts\n#EXT-X-ENDLIST\n',
        );
        await fs.writeFile(
          path.join(path.dirname(output), 'seg-00000.ts'),
          'segment',
        );
      } else await fs.writeFile(output, 'output');
      return '';
    },
  });
  try {
    return {
      result: await handler({ jobId: job.jobId, dispatchId: 'dispatch-1' }),
      calls,
      uploaded,
      commands,
      cleaned: (await fs.readdir(tempDir)).length === 0,
    };
  } catch (error) {
    return {
      error,
      calls,
      uploaded,
      cleaned: (await fs.readdir(tempDir)).length === 0,
    };
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}
test('uploads source-derived MP4, segments, cover and manifest before reporting completion, then cleans temp files', async () => {
  const f = await fixture();
  assert.equal(f.result.status, 'completed');
  assert.equal(f.uploaded.length, 4);
  assert.ok(f.uploaded.at(-1).endsWith('/index.m3u8'));
  assert.ok(
    f.uploaded.every((key) => key.startsWith('owner/video-1/scf/job-1/')),
  );
  assert.deepEqual(
    f.calls.map((x) => x.type),
    ['claim', 'heartbeat', 'complete'],
  );
  assert.equal(f.calls.at(-1).outputs[0].br, 1);
  assert.equal(f.cleaned, true);
  assert.equal(f.commands[0].binary, '/opt/bin/ffprobe');
  assert.equal(f.commands[1].binary, '/opt/bin/ffmpeg');
  assert.ok(f.commands[1].args.includes('-protocol_whitelist'));
  const encodeArgs = f.commands[1].args;
  assert.ok(encodeArgs.includes('expr:gte(t,n_forced*2)'));
  assert.equal(encodeArgs[encodeArgs.indexOf('-g') + 1], '60');
  const hls = f.commands.find(c => c.args.includes('-hls_time'));
  assert.equal(hls.args[hls.args.indexOf('-hls_time') + 1], '2');
  assert.equal(hls.args[hls.args.indexOf('-hls_flags') + 1], 'independent_segments');
});
for (const stage of ['ffmpeg', 'upload'])
  test(stage + ' failure reports failure and cleans temp files', async () => {
    const f = await fixture(stage);
    assert.ok(f.error);
    assert.equal(f.calls.at(-1).type, 'fail');
    assert.equal(
      f.calls.some((x) => x.type === 'complete'),
      false,
    );
    assert.equal(f.cleaned, true);
  });
test('uncertain completion never sends a conflicting failure callback', async () => {
  const f = await fixture('callback');
  assert.ok(f.error);
  assert.equal(f.calls.at(-1).type, 'complete');
  assert.equal(
    f.calls.some((x) => x.type === 'fail'),
    false,
  );
  assert.equal(f.cleaned, true);
});
test('process errors and deadlines are bounded and do not reveal child diagnostics', async () => {
  await assert.rejects(
    run(process.execPath, ['-e', 'console.error("sensitive");process.exit(1)']),
    /MEDIA_PROCESS_FAILED/,
  );
  await assert.rejects(
    run(process.execPath, ['-e', 'setTimeout(()=>{},10000)'], { timeout: 40 }),
    /TRANSCODE_TIMEOUT/,
  );
});
