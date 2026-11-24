'use strict';
// Opt-in isolated real-media integration harness. Uses fixture credentials, never production resources.
const fs = require('node:fs/promises');
const https = require('node:https');
const http = require('node:http');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { main_handler } = require('../index');
const { S3 } = require('../lib/s3');
const { signature } = require('../lib/protocol');
const { run } = require('../lib/process');

async function main() {
  assert.equal(process.versions.node, '18.15.0');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qrvidea-real-media-'));
  let server;
  try {
    await run('/usr/bin/openssl', [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-keyout',
      path.join(dir, 'test.key'),
      '-out',
      path.join(dir, 'test.pem'),
      '-days',
      '1',
      '-subj',
      '/CN=localhost',
      '-addext',
      'subjectAltName=DNS:localhost,IP:127.0.0.1',
    ]);
    const cert = await fs.readFile(path.join(dir, 'test.pem'));
    https.globalAgent.options.ca = cert; // Trust only this fixture certificate, never disable TLS validation.
    const env = {
      QRVIDEA_S3_ENDPOINT: 'https://localhost:19443',
      QRVIDEA_S3_ACCESS_KEY: 'scf-fixture',
      QRVIDEA_S3_SECRET_KEY: 'scf-fixture-secret',
      QRVIDEA_S3_INPUT_BUCKET: 'vod-upload',
      QRVIDEA_S3_OUTPUT_BUCKET: 'vod-mp4',
      QRVIDEA_CALLBACK_BASE_URL: 'https://localhost:19443',
      QRVIDEA_CALLBACK_SECRET: 'test-only-callback-key-32-characters',
      QRVIDEA_TEMP_DIR: path.join(dir, 'function-tmp'),
    };
    Object.assign(process.env, env);
    const storage = new S3({
      endpointUrl: env.QRVIDEA_S3_ENDPOINT,
      accessKey: env.QRVIDEA_S3_ACCESS_KEY,
      secretKey: env.QRVIDEA_S3_SECRET_KEY,
      region: 'us-east-1',
    });
    let job, complete, executionId, failure;
    const uploads = [];
    server = https.createServer(
      { key: await fs.readFile(path.join(dir, 'test.key')), cert },
      async (req, res) => {
        if (req.url === '/callback') {
          let text = '';
          for await (const bytes of req) text += bytes;
          const body = JSON.parse(text),
            timestamp = req.headers['x-qrvidea-timestamp'];
          assert.equal(
            req.headers['x-qrvidea-signature'],
            signature(env.QRVIDEA_CALLBACK_SECRET, timestamp, body),
          );
          let result = { status: 'accepted' };
          if (body.type === 'claim') {
            executionId = body.executionId;
            result = complete
              ? { status: 'completed' }
              : { status: 'claimed', job };
          }
          if (body.type === 'complete') complete = body;
          if (body.type === 'fail') failure = body;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(result));
          return;
        }
        if (req.method === 'PUT') uploads.push(req.url);
        const upstream = http.request(
          {
            hostname: 'qrvidea-scf-test-storage',
            port: 9000,
            path: req.url,
            method: req.method,
            headers: req.headers,
          },
          (response) => {
            res.writeHead(response.statusCode, response.headers);
            response.pipe(res);
          },
        );
        upstream.on('error', () => {
          res.writeHead(502);
          res.end();
        });
        req.pipe(upstream);
      },
    );
    await new Promise((resolve) => server.listen(19443, '127.0.0.1', resolve));
    const receipts = [];
    for (const audio of [true, false]) {
      complete = undefined;
      failure = undefined;
      uploads.length = 0;
      const input = path.join(dir, 'source-' + audio + '.mp4');
      await run('/opt/bin/ffmpeg', [
        '-v',
        'error',
        '-y',
        '-f',
        'lavfi',
        '-i',
        'testsrc2=size=320x180:rate=30',
        ...(audio
          ? ['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000']
          : []),
        '-t',
        '7',
        '-c:v',
        'libx264',
        '-threads',
        '1',
        '-pix_fmt',
        'yuv420p',
        ...(audio ? ['-c:a', 'aac'] : []),
        input,
      ]);
      const info = JSON.parse(
        await run('/opt/bin/ffprobe', [
          '-v',
          'error',
          '-show_format',
          '-of',
          'json',
          input,
        ]),
      );
      job = {
        jobId: 'smoke-' + audio,
        owner: 'fixture-owner',
        videoId: 'fixture-video',
        source: {
          bucket: 'video',
          key: 'fixture/source-' + audio + '.mp4',
          bytes: (await fs.stat(input)).size,
        },
        duration: Number(info.format.duration),
        variants: [
          { width: 320, height: 180, bitrate: 400, audioBitrate: 64, br: 1 },
          { width: 160, height: 90, bitrate: 200, audioBitrate: 64, br: 2 },
        ],
      };
      await storage.upload('vod-upload', job.source.key, input, 'video/mp4');
      const result = await main_handler({
        jobId: job.jobId,
        dispatchId: 'smoke-dispatch',
      });
      assert.equal(result.status, 'completed');
      assert.ok(complete);
      assert.equal(failure, undefined);
      for (const v of job.variants) {
        const key = `${job.owner}/${job.videoId}/scf/${job.jobId}/${executionId}/${v.width}_${v.height}_0.mp4`;
        const output = path.join(dir, 'verified-' + audio + '-' + v.br);
        await fs.mkdir(output);
        await storage.download(
          'vod-mp4',
          key,
          path.join(output, 'video.mp4'),
          104857600,
        );
        const probe = JSON.parse(
          await run('/opt/bin/ffprobe', [
            '-v',
            'error',
            '-show_streams',
            '-show_format',
            '-of',
            'json',
            path.join(output, 'video.mp4'),
          ]),
        );
        assert.equal(
          probe.streams.find((s) => s.codec_type === 'video').codec_name,
          'h264',
        );
        assert.equal(
          probe.streams.some((s) => s.codec_type === 'audio'),
          audio,
        );
        assert.equal(
          probe.streams.find((s) => s.codec_type === 'video').width,
          v.width,
        );
        await storage.download(
          'vod-mp4',
          key + '/index.m3u8',
          path.join(output, 'index.m3u8'),
          65536,
        );
        const manifest = await fs.readFile(
          path.join(output, 'index.m3u8'),
          'utf8',
        );
        const segments = manifest
          .split('\n')
          .filter((s) => s && !s.startsWith('#'));
        assert.ok(segments.length >= 2);
        assert.match(manifest, /#EXT-X-ENDLIST/);
        for (const file of [...segments, 'cover.jpg'])
          await storage.download(
            'vod-mp4',
            key + '/' + file,
            path.join(output, file),
            104857600,
          );
        await run('/opt/bin/ffmpeg', [
          '-v',
          'error',
          '-ss',
          '6',
          '-i',
          path.join(output, 'index.m3u8'),
          '-frames:v',
          '1',
          '-f',
          'null',
          '-',
        ]);
        assert.ok((await fs.stat(path.join(output, 'cover.jpg'))).size > 100);
      }
      assert.deepEqual(await fs.readdir(env.QRVIDEA_TEMP_DIR), []);
      const duplicate = await main_handler({
        jobId: job.jobId,
        dispatchId: 'smoke-dispatch',
      });
      assert.equal(duplicate.status, 'completed');
      receipts.push({
        audio,
        variants: job.variants.length,
        uploadedObjects: uploads.length - 1,
        sourceSha256: createHash('sha256')
          .update(await fs.readFile(input))
          .digest('hex'),
        hlsSeekAfterSixSeconds: true,
        callbackHmacVerified: true,
        tempCleaned: true,
      });
    }
    console.log(
      JSON.stringify(
        {
          runtime: process.version,
          storage: 'isolated RustFS with TLS proxy and private buckets',
          ffmpeg: 'local test binaries, not the unverified Tencent Layer',
          cases: receipts,
        },
        null,
        2,
      ),
    );
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await fs.rm(dir, { recursive: true, force: true });
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
